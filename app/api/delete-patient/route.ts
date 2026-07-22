import { NextResponse, type NextRequest } from "next/server";

import { withTransaction } from "@/lib/server/database";
import { flushBroadcasts } from "@/lib/server/event-broadcaster";
import { BadRequestError, requirePositiveIntParam } from "@/lib/server/params";
import {
  NotFoundError,
  PatientOperationError,
  safelyDeletePatient
} from "@/lib/server/patient-service";

export const dynamic = "force-dynamic";

// POST (not GET): mutation endpoint; a GET write invites browser prefetch/retry.
export async function POST(request: NextRequest) {
  try {
    const patientId = requirePositiveIntParam(request.nextUrl.searchParams, "patient-id");
    const { broadcasts } = await withTransaction((conn) =>
      safelyDeletePatient(patientId, conn)
    );
    flushBroadcasts(broadcasts);
    return NextResponse.json(true);
  } catch (error) {
    if (error instanceof BadRequestError) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }
    if (error instanceof NotFoundError) {
      return NextResponse.json({ error: error.message }, { status: 404 });
    }
    if (error instanceof PatientOperationError) {
      return NextResponse.json({ error: error.message }, { status: 503 });
    }
    console.error("delete-patient failed", error);
    return NextResponse.json({ error: "Failed to delete patient" }, { status: 500 });
  }
}
