import { NextResponse, type NextRequest } from "next/server";

import { BadRequestError, requirePositiveIntParam } from "@/lib/server/params";
import { listVisitIdByPatientAndMonth } from "@/lib/server/visit-service";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  try {
    const params = request.nextUrl.searchParams;
    const patientId = requirePositiveIntParam(params, "patient-id");
    const year = requirePositiveIntParam(params, "year");
    const month = requirePositiveIntParam(params, "month");
    const ids = await listVisitIdByPatientAndMonth(patientId, year, month);
    return NextResponse.json(ids);
  } catch (error) {
    if (error instanceof BadRequestError) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }
    console.error("list-visit-id-by-patient-and-month failed", error);
    return NextResponse.json(
      { error: "Failed to list visit ids" },
      { status: 500 }
    );
  }
}
