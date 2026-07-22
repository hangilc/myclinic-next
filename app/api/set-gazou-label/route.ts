import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";

import { gazouLabelSchema } from "@/lib/models/gazou-label";
import { MiscOperationError, setGazouLabel } from "@/lib/server/misc-service";
import { withTransaction } from "@/lib/server/database";
import { flushBroadcasts } from "@/lib/server/event-broadcaster";

export const dynamic = "force-dynamic";

export async function POST(request: NextRequest) {
  try {
    const body = gazouLabelSchema.parse(await request.json());
    const { broadcasts } = await withTransaction((conn) => setGazouLabel(body, conn));
    flushBroadcasts(broadcasts);
    return NextResponse.json(true);
  } catch (error) {
    if (error instanceof z.ZodError) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }
    if (error instanceof MiscOperationError) {
      return NextResponse.json({ error: error.message }, { status: 503 });
    }
    console.error("set-gazou-label failed", error);
    return NextResponse.json({ error: "Failed to set gazou label" }, { status: 500 });
  }
}
