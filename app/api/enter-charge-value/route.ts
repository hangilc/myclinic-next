import { NextResponse, type NextRequest } from "next/server";

import {
  BadRequestError,
  requireNonNegativeIntParam,
  requirePositiveIntParam
} from "@/lib/server/params";
import { MiscOperationError, enterChargeValue } from "@/lib/server/misc-service";
import { NotFoundError } from "@/lib/server/patient-service";
import { withTransaction } from "@/lib/server/database";
import { flushBroadcasts } from "@/lib/server/event-broadcaster";

export const dynamic = "force-dynamic";

export async function POST(request: NextRequest) {
  try {
    const params = request.nextUrl.searchParams;
    const visitId = requirePositiveIntParam(params, "visit-id");
    const chargeValue = requireNonNegativeIntParam(params, "charge-value");
    const { value, broadcasts } = await withTransaction((conn) =>
      enterChargeValue(visitId, chargeValue, conn)
    );
    flushBroadcasts(broadcasts);
    return NextResponse.json(value);
  } catch (error) {
    if (error instanceof BadRequestError) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }
    if (error instanceof NotFoundError) {
      return NextResponse.json({ error: error.message }, { status: 404 });
    }
    if (error instanceof MiscOperationError) {
      return NextResponse.json({ error: error.message }, { status: 503 });
    }
    console.error("enter-charge-value failed", error);
    return NextResponse.json({ error: "Failed to enter charge" }, { status: 500 });
  }
}
