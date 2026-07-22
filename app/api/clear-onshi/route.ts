import { NextResponse, type NextRequest } from "next/server";

import { withTransaction } from "@/lib/server/database";
import { flushBroadcasts } from "@/lib/server/event-broadcaster";
import { BadRequestError, requirePositiveIntParam } from "@/lib/server/params";
import { UtilityOperationError, clearOnshi } from "@/lib/server/utility-service";

export const dynamic = "force-dynamic";

// POST (not GET): mutation endpoint; a GET write invites browser prefetch/retry.
export async function POST(request: NextRequest) {
  try {
    const visitId = requirePositiveIntParam(request.nextUrl.searchParams, "visit-id");
    const { broadcasts } = await withTransaction((conn) =>
      clearOnshi(visitId, conn)
    );
    flushBroadcasts(broadcasts);
    return NextResponse.json(true);
  } catch (error) {
    if (error instanceof BadRequestError) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }
    if (error instanceof UtilityOperationError) {
      return NextResponse.json({ error: error.message }, { status: 503 });
    }
    console.error("clear-onshi failed", error);
    return NextResponse.json({ error: "Failed to clear onshi" }, { status: 500 });
  }
}
