import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";

import { createShinryouConductRequestSchema } from "@/lib/models/create-shinryou-conduct-request";
import { MiscOperationError, batchEnterShinryouConduct } from "@/lib/server/misc-service";
import { withTransaction } from "@/lib/server/database";
import { flushBroadcasts } from "@/lib/server/event-broadcaster";

export const dynamic = "force-dynamic";

export async function POST(request: NextRequest) {
  try {
    const body = createShinryouConductRequestSchema.parse(await request.json());
    const { value, broadcasts } = await withTransaction((conn) =>
      batchEnterShinryouConduct(body, conn)
    );
    flushBroadcasts(broadcasts);
    return NextResponse.json(value);
  } catch (error) {
    if (error instanceof z.ZodError) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }
    if (error instanceof MiscOperationError) {
      return NextResponse.json({ error: error.message }, { status: 503 });
    }
    console.error("batch-enter-shinryou-conduct failed", error);
    return NextResponse.json({ error: "Failed to batch enter shinryou/conduct" }, { status: 500 });
  }
}
