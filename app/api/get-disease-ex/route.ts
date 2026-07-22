import { NextResponse, type NextRequest } from "next/server";

import { BadRequestError, requirePositiveIntParam } from "@/lib/server/params";
import { ClinicalOperationError, getDiseaseEx } from "@/lib/server/clinical-service";
import { NotFoundError } from "@/lib/server/patient-service";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  try {
    const diseaseId = requirePositiveIntParam(request.nextUrl.searchParams, "disease-id");
    const result = await getDiseaseEx(diseaseId);
    return NextResponse.json(result);
  } catch (error) {
    if (error instanceof BadRequestError) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }
    if (error instanceof NotFoundError) {
      return NextResponse.json({ error: error.message }, { status: 404 });
    }
    if (error instanceof ClinicalOperationError) {
      return NextResponse.json({ error: error.message }, { status: 503 });
    }
    console.error("get-disease-ex failed", error);
    return NextResponse.json({ error: "Failed to get disease" }, { status: 500 });
  }
}
