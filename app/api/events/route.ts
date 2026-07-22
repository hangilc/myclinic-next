import { eventBroadcaster } from "@/lib/server/event-broadcaster";
import type { AppEventMessage } from "@/lib/app-event/app-event";
import { initLegacyWsRelay } from "@/lib/server/legacy-ws-relay";
import { getNextAppEventId } from "@/lib/server/visit-service";

export const dynamic = "force-dynamic";

// Initialize lastAppEventId before the client subscribes, so the first event
// isn't skipped. Done lazily on the first request (not at module load) so that
// `next build` — which imports this route to collect page data — never touches
// the DB. Runs once; the promise is cached across requests.
let initPromise: Promise<void> | null = null;

function ensureInitialized(): Promise<void> {
  if (initPromise) return initPromise;
  const p = getNextAppEventId()
    .then((nextId) => {
      eventBroadcaster.lastAppEventId = nextId > 0 ? nextId - 1 : 0;
      initLegacyWsRelay();
    })
    .catch((e) => {
      console.error("Failed to init lastAppEventId:", e);
      initLegacyWsRelay();
    });
  initPromise = p;
  return p;
}

export async function GET() {
  await ensureInitialized();

  const encoder = new TextEncoder();

  const stream = new ReadableStream({
    start(controller) {
      let closed = false;

      function send(message: AppEventMessage) {
        if (closed) return;
        try {
          const data = JSON.stringify(message);
          controller.enqueue(encoder.encode(`data: ${data}\n\n`));
        } catch {
          cleanup();
        }
      }

      function cleanup() {
        if (closed) return;
        closed = true;
        unsubscribe();
        clearInterval(heartbeatInterval);
        clearInterval(checkClosed);
      }

      // Send initial heartbeat so client knows connection is live
      send({ format: "heart-beat" });

      const unsubscribe = eventBroadcaster.subscribe(send);

      // Periodic heartbeat to keep connection alive
      const heartbeatInterval = setInterval(() => {
        send({ format: "heart-beat" });
      }, 30000);

      // Cleanup when client disconnects
      const checkClosed = setInterval(() => {
        try {
          if (controller.desiredSize === null) {
            cleanup();
          }
        } catch {
          cleanup();
        }
      }, 5000);
    },
  });

  return new Response(stream, {
    headers: {
      "Content-Type": "text/event-stream",
      "Cache-Control": "no-cache, no-transform",
      Connection: "keep-alive",
    },
  });
}
