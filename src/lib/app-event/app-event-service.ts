import type {
  AppEventBody,
  AppEventKind,
  AppEventMessage,
  AppEventModel,
  ModelEventMap,
} from "./app-event";
import { getNextAppEventId, listAppEventSince } from "@/lib/api";

// --- Subscriber registry ---

type Subscriber<M extends AppEventModel = AppEventModel> = (
  kind: AppEventKind,
  data: ModelEventMap[M],
  appEventId: number
) => void;

type RawSubscriber = (message: AppEventMessage) => void;

const subscribers = new Map<AppEventModel, Set<Subscriber>>();
const rawSubscribers = new Set<RawSubscriber>();

export function subscribeAppEvent<M extends AppEventModel>(
  model: M,
  callback: Subscriber<M>
): () => void {
  let set = subscribers.get(model);
  if (!set) {
    set = new Set();
    subscribers.set(model, set);
  }
  set.add(callback as Subscriber);
  return () => {
    set!.delete(callback as Subscriber);
  };
}

/**
 * Subscribe to raw AppEventMessage (for non-appevent formats like hotline-beep, heart-beat).
 */
export function subscribeRawAppEvent(callback: RawSubscriber): () => void {
  rawSubscribers.add(callback);
  return () => {
    rawSubscribers.delete(callback);
  };
}

// --- Event dispatch ---

function dispatchAppEvent(appEventId: number, body: AppEventBody): void {
  const set = subscribers.get(body.model);
  if (set) {
    for (const cb of set) {
      try {
        cb(body.kind, body.data, appEventId);
      } catch (err) {
        console.error("App event subscriber error:", err);
      }
    }
  }
}

function dispatchRaw(message: AppEventMessage): void {
  for (const cb of rawSubscribers) {
    try {
      cb(message);
    } catch (err) {
      console.error("Raw app event subscriber error:", err);
    }
  }
}

// --- ID tracking & gap fill ---

let nextAppEventId = 0;
let initialized = false;

async function initialize(): Promise<void> {
  if (initialized) return;
  initialized = true;
  nextAppEventId = await getNextAppEventId();
  console.log("app-event-service: initialized nextAppEventId to", nextAppEventId);
}

function parseAppEventData(model: string, data: string): unknown {
  try {
    return JSON.parse(data);
  } catch {
    console.error("Failed to parse app event data for model:", model);
    return null;
  }
}

function handleSingleEvent(
  appEventId: number,
  model: string,
  kind: string,
  data: string
): void {
  if (appEventId < nextAppEventId) {
    // Already processed — e.g. an SSE delivery and a reconnect catch-up overlap.
    return;
  }
  // Advance past this id even if the payload can't be parsed, so a single bad
  // event can't wedge gap-fill / catch-up into re-fetching it forever.
  nextAppEventId = appEventId + 1;
  const parsed = parseAppEventData(model, data);
  if (parsed === null) return;
  dispatchAppEvent(appEventId, {
    model: model as AppEventModel,
    kind: kind as AppEventKind,
    data: parsed as ModelEventMap[AppEventModel],
  });
}

// A forward gap in the id sequence almost always means the missing rows belong
// to transactions that committed out of id order (or are still committing) and
// simply aren't visible to our SELECT yet. Wait briefly and re-read instead of
// advancing the cursor past them — advancing would drop them permanently, since
// nothing ever re-reads below the cursor. A genuinely absent id is a rollback
// gap in the AUTO_INCREMENT sequence: after GAP_MAX_RETRIES with no forward
// progress we skip it so the stream can't stall forever.
const GAP_RETRY_DELAY_MS = 200;
const GAP_MAX_RETRIES = 10;

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/**
 * Dispatch events from the DB starting at nextAppEventId in strict, contiguous
 * id order, stopping at the first id that isn't visible yet rather than skipping
 * over it. `throughId` is an id we KNOW exists (it was just delivered live), so a
 * hole before it is an in-flight, not-yet-committed row: wait GAP_RETRY_DELAY_MS
 * and re-read. Only after GAP_MAX_RETRIES with no forward progress do we treat
 * the hole as a permanent rollback gap and skip past it.
 */
async function drainFromCursor(throughId: number): Promise<void> {
  let retries = 0;
  for (;;) {
    const before = nextAppEventId;
    const events = await listAppEventSince(nextAppEventId);
    for (const event of events) {
      // events come back ordered by ascending id; stop at the first id that
      // isn't the next one we expect, leaving the cursor on the hole.
      if (event.appEventId !== nextAppEventId) break;
      handleSingleEvent(event.appEventId, event.model, event.kind, event.data);
    }
    if (nextAppEventId > throughId) return;
    if (nextAppEventId > before) {
      // Progressed but a further hole remains — give the new hole a fresh budget.
      retries = 0;
    } else if (retries >= GAP_MAX_RETRIES) {
      console.warn(
        `app-event-service: app_event id ${nextAppEventId} still missing after ` +
          `${retries} retries; skipping (presumed rollback gap)`
      );
      nextAppEventId += 1;
      retries = 0;
      continue; // re-read from just past the gap without waiting
    } else {
      retries += 1;
    }
    await delay(GAP_RETRY_DELAY_MS);
  }
}

/**
 * Recover any events newer than our cursor, up to the server's current head.
 * Runs on (re)connect and on the periodic poll. Two independent gaps make this
 * necessary: a disconnect window (the server only pushes forward, so an event
 * with no later event to trigger a live gap-fill would be dropped), and a
 * trailing event whose SSE push is simply missed with nothing behind it to
 * re-trigger delivery. Uses drainFromCursor so a hole (an id whose transaction
 * hasn't committed yet) is waited on rather than skipped — the same guarantee
 * the live forward-gap path gives.
 */
async function catchUp(): Promise<void> {
  const serverNextId = await getNextAppEventId();
  if (serverNextId > nextAppEventId) {
    // serverNextId - 1 is the highest committed id, so it's a real row we can
    // safely wait for; drainFromCursor dispatches everything up to it in order.
    await drainFromCursor(serverNextId - 1);
  }
}

// --- Message queue & processing ---

const eventQueue: AppEventMessage[] = [];
let isProcessing = false;
let catchUpPending = false;

async function processQueue(): Promise<void> {
  if (isProcessing) return;
  isProcessing = true;
  try {
    // Run catch-up and queued messages under the same lock so they can't
    // dispatch out of order or concurrently.
    while (catchUpPending || eventQueue.length > 0) {
      if (catchUpPending) {
        catchUpPending = false;
        await catchUp();
      }
      while (eventQueue.length > 0) {
        const message = eventQueue.shift()!;
        await handleMessage(message);
      }
    }
  } finally {
    isProcessing = false;
  }
}

async function handleMessage(message: AppEventMessage): Promise<void> {
  if (message.format === "appevent") {
    const { appEventId, model, kind, data } = message.data;
    if (appEventId < nextAppEventId) {
      // Already processed (e.g. an SSE delivery raced a catch-up). Ignore.
      return;
    }
    if (appEventId === nextAppEventId) {
      // In order — dispatch straight from the payload, no DB round-trip.
      handleSingleEvent(appEventId, model, kind, data);
    } else {
      // Forward gap — fill the missing ids from the DB in strict id order,
      // waiting for any in-flight commits rather than skipping past them. This
      // also dispatches the triggering event (appEventId) once the cursor
      // reaches it, so no separate handleSingleEvent call is needed here.
      await drainFromCursor(appEventId);
    }
  }
  // Always dispatch raw so subscribers to hotline-beep, heart-beat, etc. can receive
  dispatchRaw(message);
}

// --- SSE connection (singleton) ---

// Safety-net poll. Even with the live forward-gap fill, a trailing event whose
// SSE push is missed has no later event to trigger recovery; polling the
// server's head every few seconds closes that hole. Mirrors the legacy client's
// getNextAppEventId poll.
const POLL_INTERVAL_MS = 5000;

let started = false;
let eventSource: EventSource | null = null;
let reconnectTimer: ReturnType<typeof setTimeout> | null = null;
let pollTimer: ReturnType<typeof setInterval> | null = null;

function pollForMissedEvents(): void {
  // Wait for the cursor to be seeded; otherwise catchUp would drain from 0 and
  // replay the entire event history. nextAppEventId is 0 only before the initial
  // getNextAppEventId() resolves (a real seed is always >= 1).
  if (nextAppEventId === 0) return;
  // Reuse the same catch-up path (and thus the same processQueue lock) as
  // reconnect, so the poll can't dispatch concurrently with SSE handling.
  catchUpPending = true;
  processQueue().catch((err) => {
    console.error("App event poll error:", err);
  });
}

function connect(): void {
  eventSource = new EventSource("/api/events");

  eventSource.onopen = () => {
    // (Re)connected — pull anything broadcast while the connection was down.
    catchUpPending = true;
    processQueue().catch((err) => {
      console.error("App event catch-up error:", err);
    });
  };

  eventSource.onmessage = (event) => {
    try {
      const message: AppEventMessage = JSON.parse(event.data);
      if (message.format === "heart-beat") return;
      console.log("event message", message);
      eventQueue.push(message);
      processQueue().catch((err) => {
        console.error("App event processQueue error:", err);
      });
    } catch (err) {
      console.error("Failed to parse SSE message:", err);
    }
  };

  eventSource.onerror = () => {
    eventSource?.close();
    eventSource = null;
    reconnectTimer = setTimeout(connect, 2000);
  };
}

export function startAppEventService(): void {
  if (started) return;
  started = true;
  initialize().then(() => {
    connect();
  }).catch((e) => {
    console.error("app-event-service: init failed, connecting anyway:", e);
    connect();
  });
  if (!pollTimer) {
    pollTimer = setInterval(pollForMissedEvents, POLL_INTERVAL_MS);
  }
}

export function stopAppEventService(): void {
  started = false;
  eventSource?.close();
  eventSource = null;
  if (reconnectTimer) {
    clearTimeout(reconnectTimer);
    reconnectTimer = null;
  }
  if (pollTimer) {
    clearInterval(pollTimer);
    pollTimer = null;
  }
}
