import type { AppEventMessage } from "@/lib/app-event/app-event";

type Listener = (message: AppEventMessage) => void;

class EventBroadcaster {
  private listeners = new Set<Listener>();
  private _lastAppEventId = 0;

  subscribe(listener: Listener): () => void {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }

  broadcast(message: AppEventMessage): void {
    for (const listener of this.listeners) {
      try {
        listener(message);
      } catch (err) {
        console.error("SSE listener error:", err);
      }
    }
  }

  get clientCount(): number {
    return this.listeners.size;
  }

  get lastAppEventId(): number {
    return this._lastAppEventId;
  }

  set lastAppEventId(id: number) {
    if (id > this._lastAppEventId) {
      this._lastAppEventId = id;
    }
  }
}

// Singleton — survives across hot reloads in dev via globalThis
const globalKey = "__eventBroadcaster";

function getEventBroadcaster(): EventBroadcaster {
  const g = globalThis as unknown as Record<string, EventBroadcaster>;
  if (!g[globalKey]) {
    g[globalKey] = new EventBroadcaster();
  }
  return g[globalKey];
}

export const eventBroadcaster = getEventBroadcaster();

export function broadcastAppEvent(
  appEventId: number,
  model: string,
  kind: string,
  data: unknown
): void {
  const dataStr = typeof data === "string" ? data : JSON.stringify(data);
  eventBroadcaster.broadcast({
    format: "appevent",
    data: { appEventId, model, kind, data: dataStr },
  });
  eventBroadcaster.lastAppEventId = appEventId;
}

/**
 * A broadcast a mutation wants to emit, but only AFTER its transaction commits.
 *
 * Convention: a mutation helper takes `conn: PoolConnection` and, instead of
 * broadcasting directly (which would emit phantom events if the caller's
 * transaction rolls back), returns the events via `Broadcasting<T>`. The caller
 * runs the mutation inside `withTransaction` and calls `flushBroadcasts` once
 * the transaction has committed.
 */
export interface PendingBroadcast {
  appEventId: number;
  model: string;
  kind: string;
  data: unknown;
}

/** A mutation result paired with the broadcasts to emit after commit. */
export interface Broadcasting<T> {
  value: T;
  broadcasts: PendingBroadcast[];
}

/** Emit queued broadcasts. Call AFTER the transaction has committed. */
export function flushBroadcasts(broadcasts: PendingBroadcast[]): void {
  for (const b of broadcasts) {
    if (b.appEventId > 0) {
      broadcastAppEvent(b.appEventId, b.model, b.kind, b.data);
    }
  }
}
