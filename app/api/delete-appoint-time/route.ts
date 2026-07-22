import { NextResponse, type NextRequest } from "next/server";

import {
  AppointOperationError,
  deleteAppointTime
} from "@/lib/server/appoint-service";
import { withTransaction } from "@/lib/server/database";
import { flushBroadcasts } from "@/lib/server/event-broadcaster";
import { notifyLegacyServer } from "@/lib/server/notify-legacy-server";
import { NotFoundError } from "@/lib/server/patient-service";
import { BadRequestError, requirePositiveIntParam } from "@/lib/server/params";

export const dynamic = "force-dynamic";

// POST (not GET): mutation endpoint; a GET write invites browser prefetch/retry.
export async function POST(request: NextRequest) {
  try {
    const appointTimeId = requirePositiveIntParam(
      request.nextUrl.searchParams,
      "appoint-time-id"
    );
    const { broadcasts } = await withTransaction((conn) =>
      deleteAppointTime(appointTimeId, conn)
    );
    flushBroadcasts(broadcasts);
    notifyLegacyServer();
    return NextResponse.json(true);
  } catch (error) {
    if (error instanceof BadRequestError) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }
    if (error instanceof AppointOperationError) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }
    if (error instanceof NotFoundError) {
      return NextResponse.json({ error: error.message }, { status: 404 });
    }
    console.error("delete-appoint-time failed", error);
    return NextResponse.json({ error: "Failed to delete appoint time" }, { status: 500 });
  }
}
