import { NextResponse, type NextRequest } from "next/server";

import {
  BadRequestError,
  requirePositiveIntParam,
} from "@/lib/server/params";
import { listVisitDatesByPatientAndShinryoucode } from "@/lib/server/visit-service";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  try {
    const params = request.nextUrl.searchParams;
    const patientId = requirePositiveIntParam(params, "patient-id");
    const shinryoucode = requirePositiveIntParam(params, "shinryoucode");
    const dates = await listVisitDatesByPatientAndShinryoucode(
      patientId,
      shinryoucode
    );
    return NextResponse.json(dates);
  } catch (error) {
    if (error instanceof BadRequestError) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }
    console.error("list-visit-dates-by-patient-and-shinryoucode failed", error);
    return NextResponse.json(
      { error: "Failed to list visit dates" },
      { status: 500 }
    );
  }
}
