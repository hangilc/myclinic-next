import { NextResponse, type NextRequest } from "next/server";

import { searchAppointByPatientId } from "@/lib/server/appoint-service";
import { BadRequestError, requirePositiveIntParam } from "@/lib/server/params";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  try {
    const patientId = requirePositiveIntParam(request.nextUrl.searchParams, "patient-id");
    const result = await searchAppointByPatientId(patientId);
    return NextResponse.json(result.map((x) => [x.appoint, x.appointTime]));
  } catch (error) {
    if (error instanceof BadRequestError) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }
    console.error("search-appoint-by-patient-id failed", error);
    return NextResponse.json({ error: "Failed to search appoint" }, { status: 500 });
  }
}
