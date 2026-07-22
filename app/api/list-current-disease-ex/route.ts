import { NextResponse, type NextRequest } from "next/server";

import { BadRequestError, requirePositiveIntParam } from "@/lib/server/params";
import { ClinicalOperationError, listCurrentDiseaseEx } from "@/lib/server/clinical-service";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  try {
    const patientId = requirePositiveIntParam(request.nextUrl.searchParams, "patient-id");
    const result = await listCurrentDiseaseEx(patientId);
    return NextResponse.json(result);
  } catch (error) {
    if (error instanceof BadRequestError) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }
    if (error instanceof ClinicalOperationError) {
      return NextResponse.json({ error: error.message }, { status: 503 });
    }
    console.error("list-current-disease-ex failed", error);
    return NextResponse.json({ error: "Failed to list current diseases" }, { status: 500 });
  }
}
