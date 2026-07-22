import { NextResponse, type NextRequest } from "next/server";

import {
  BadRequestError,
  requireNonNegativeIntParam,
  requirePositiveIntParam
} from "@/lib/server/params";
import { MiscOperationError, updateChargeValue } from "@/lib/server/misc-service";
import { withTransaction } from "@/lib/server/database";
import { flushBroadcasts } from "@/lib/server/event-broadcaster";

export const dynamic = "force-dynamic";

// POST (not GET): mutation endpoint; a GET write invites browser prefetch/retry.
export async function POST(request: NextRequest) {
  try {
    const params = request.nextUrl.searchParams;
    const visitId = requirePositiveIntParam(params, "visit-id");
    const chargeValue = requireNonNegativeIntParam(params, "charge-value");
    const { broadcasts } = await withTransaction((conn) =>
      updateChargeValue(visitId, chargeValue, conn)
    );
    flushBroadcasts(broadcasts);
    return NextResponse.json({ visitId, charge: chargeValue });
  } catch (error) {
    if (error instanceof BadRequestError) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }
    if (error instanceof MiscOperationError) {
      return NextResponse.json({ error: error.message }, { status: 503 });
    }
    console.error("update-charge-value failed", error);
    return NextResponse.json({ error: "Failed to update charge" }, { status: 500 });
  }
}
