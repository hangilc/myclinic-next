import { NextResponse, type NextRequest } from "next/server";
import { ZodError } from "zod";

import { wqueueSchema } from "@/lib/models/wqueue";
import { enterWqueue } from "@/lib/server/visit-service";
import { withTransaction } from "@/lib/server/database";
import { flushBroadcasts } from "@/lib/server/event-broadcaster";
import { notifyLegacyServer } from "@/lib/server/notify-legacy-server";

export const dynamic = "force-dynamic";

export async function POST(request: NextRequest) {
  try {
    const payload = await request.json();
    const wqueue = wqueueSchema.parse(payload);
    const { broadcasts } = await withTransaction((conn) =>
      enterWqueue(wqueue, conn)
    );
    flushBroadcasts(broadcasts);
    notifyLegacyServer();
    return NextResponse.json(true);
  } catch (error) {
    if (error instanceof ZodError) {
      return NextResponse.json({ error: "Invalid wqueue payload" }, { status: 400 });
    }
    console.error("enter-wqueue failed", error);
    return NextResponse.json({ error: "Failed to enter wqueue" }, { status: 500 });
  }
}
