import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";

import { BadRequestError, requirePositiveIntParam } from "@/lib/server/params";
import { MiscOperationError, batchEnterShinryou } from "@/lib/server/misc-service";
import { withTransaction } from "@/lib/server/database";
import { flushBroadcasts } from "@/lib/server/event-broadcaster";

const schema = z.array(z.number().int());

export const dynamic = "force-dynamic";

export async function POST(request: NextRequest) {
  try {
    const visitId = requirePositiveIntParam(request.nextUrl.searchParams, "visit-id");
    const codes = schema.parse(await request.json());
    const { value, broadcasts } = await withTransaction((conn) =>
      batchEnterShinryou(visitId, codes, conn)
    );
    flushBroadcasts(broadcasts);
    return NextResponse.json(value);
  } catch (error) {
    if (error instanceof z.ZodError || error instanceof BadRequestError) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }
    if (error instanceof MiscOperationError) {
      return NextResponse.json({ error: error.message }, { status: 503 });
    }
    console.error("batch-enter-shinryou failed", error);
    return NextResponse.json({ error: "Failed to batch enter shinryou" }, { status: 500 });
  }
}
