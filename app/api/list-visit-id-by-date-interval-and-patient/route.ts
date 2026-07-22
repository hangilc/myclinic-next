import { NextResponse, type NextRequest } from "next/server";

import {
  BadRequestError,
  requirePositiveIntParam,
  requireQueryParam
} from "@/lib/server/params";
import { listVisitIdByDateIntervalAndPatient } from "@/lib/server/visit-service";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  try {
    const params = request.nextUrl.searchParams;
    const from = requireQueryParam(params, "from");
    const upto = requireQueryParam(params, "upto");
    const patientId = requirePositiveIntParam(params, "patient-id");
    const ids = await listVisitIdByDateIntervalAndPatient(from, upto, patientId);
    return NextResponse.json(ids);
  } catch (error) {
    if (error instanceof BadRequestError) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }
    console.error("list-visit-id-by-date-interval-and-patient failed", error);
    return NextResponse.json(
      { error: "Failed to list visit ids" },
      { status: 500 }
    );
  }
}
