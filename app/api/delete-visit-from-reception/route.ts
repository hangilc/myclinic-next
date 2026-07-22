import { NextResponse, type NextRequest } from "next/server";

import { NotFoundError } from "@/lib/server/patient-service";
import { BadRequestError, requirePositiveIntParam } from "@/lib/server/params";
import {
  AppOperationError,
  deleteVisitFromReception
} from "@/lib/server/visit-service";
import { withTransaction } from "@/lib/server/database";
import { flushBroadcasts } from "@/lib/server/event-broadcaster";
import { notifyLegacyServer } from "@/lib/server/notify-legacy-server";

export const dynamic = "force-dynamic";

// POST (not GET): mutation endpoint; a GET write invites browser prefetch/retry.
export async function POST(request: NextRequest) {
  try {
    const visitId = requirePositiveIntParam(request.nextUrl.searchParams, "visit-id");
    const { broadcasts } = await withTransaction((conn) =>
      deleteVisitFromReception(visitId, conn)
    );
    flushBroadcasts(broadcasts);
    notifyLegacyServer();
    return NextResponse.json(true);
  } catch (error) {
    if (error instanceof BadRequestError) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }
    if (error instanceof AppOperationError) {
      return NextResponse.json({ error: error.message }, { status: 503 });
    }
    if (error instanceof NotFoundError) {
      return NextResponse.json({ error: error.message }, { status: 404 });
    }
    console.error("delete-visit-from-reception failed", error);
    return NextResponse.json(
      { error: "Failed to delete visit from reception" },
      { status: 500 }
    );
  }
}
