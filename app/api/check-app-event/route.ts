import { NextResponse } from "next/server";

import { eventBroadcaster } from "@/lib/server/event-broadcaster";
import { listAppEventSince } from "@/lib/server/visit-service";

export const dynamic = "force-dynamic";

let checking = false;
// Set when a check is requested while one is already in flight. The in-flight
// run will loop once more so the trailing request still triggers a fresh DB
// read. Dropping it outright loses events from a burst (e.g. the multiple
// app_events a マイナンバーカード reception creates) whose later rows weren't yet
// visible to the in-flight query.
let pending = false;

async function broadcastNewEvents(): Promise<void> {
  const lastId = eventBroadcaster.lastAppEventId;
  const events = await listAppEventSince(lastId + 1);
  for (const event of events) {
    eventBroadcaster.broadcast({
      format: "appevent",
      data: {
        appEventId: event.appEventId,
        model: event.model,
        kind: event.kind,
        data: event.data,
      },
    });
    eventBroadcaster.lastAppEventId = event.appEventId;
  }
}

export async function GET() {
  if (checking) {
    pending = true;
    return NextResponse.json(true);
  }
  checking = true;
  try {
    do {
      pending = false;
      await broadcastNewEvents();
    } while (pending);
    return NextResponse.json(true);
  } catch (error) {
    console.error("check-app-event failed", error);
    return NextResponse.json(
      { error: "Failed to check app events" },
      { status: 500 }
    );
  } finally {
    checking = false;
  }
}
