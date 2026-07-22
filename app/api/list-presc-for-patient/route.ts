import { NextResponse, type NextRequest } from "next/server";

import {
  BadRequestError,
  requireNonNegativeIntParam,
  requirePositiveIntParam
} from "@/lib/server/params";
import { MiscOperationError, listPrescForPatient } from "@/lib/server/misc-service";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  try {
    const params = request.nextUrl.searchParams;
    const patientId = requirePositiveIntParam(params, "patient-id");
    const limit = requirePositiveIntParam(params, "limit");
    const offset = requireNonNegativeIntParam(params, "offset");
    return NextResponse.json(await listPrescForPatient(patientId, limit, offset));
  } catch (error) {
    if (error instanceof BadRequestError) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }
    if (error instanceof MiscOperationError) {
      return NextResponse.json({ error: error.message }, { status: 503 });
    }
    const msg = error instanceof Error ? error.message : String(error);
    const stack = error instanceof Error ? error.stack : "";
    console.error("list-presc-for-patient failed", msg, stack);
    return NextResponse.json({ error: "Failed to list prescriptions: " + msg }, { status: 500 });
  }
}
