import { NextResponse, type NextRequest } from "next/server";
import { ZodError } from "zod";

import { wqueueSchema } from "@/lib/models/wqueue";
import { NotFoundError } from "@/lib/server/patient-service";
import { updateWqueue } from "@/lib/server/visit-service";
import { withTransaction } from "@/lib/server/database";
import { flushBroadcasts } from "@/lib/server/event-broadcaster";
import { notifyLegacyServer } from "@/lib/server/notify-legacy-server";

export const dynamic = "force-dynamic";

export async function POST(request: NextRequest) {
  try {
    const payload = await request.json();
    const wqueue = wqueueSchema.parse(payload);
    const { broadcasts } = await withTransaction((conn) =>
      updateWqueue(wqueue, conn)
    );
    flushBroadcasts(broadcasts);
    notifyLegacyServer();
    return NextResponse.json(true);
  } catch (error) {
    if (error instanceof ZodError) {
      return NextResponse.json({ error: "Invalid wqueue payload" }, { status: 400 });
    }
    if (error instanceof NotFoundError) {
      return NextResponse.json({ error: error.message }, { status: 404 });
    }
    console.error("update-wqueue failed", error);
    return NextResponse.json({ error: "Failed to update wqueue" }, { status: 500 });
  }
}
