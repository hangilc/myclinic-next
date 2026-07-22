import { NextResponse, type NextRequest } from "next/server";

import {
  BadRequestError,
  requirePositiveIntParam,
  requireQueryParam
} from "@/lib/server/params";
import { ClinicalOperationError, listDiseaseExActiveAt } from "@/lib/server/clinical-service";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  try {
    const params = request.nextUrl.searchParams;
    const patientId = requirePositiveIntParam(params, "patient-id");
    const at = requireQueryParam(params, "at");
    const result = await listDiseaseExActiveAt(patientId, at);
    return NextResponse.json(result);
  } catch (error) {
    if (error instanceof BadRequestError) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }
    if (error instanceof ClinicalOperationError) {
      return NextResponse.json({ error: error.message }, { status: 503 });
    }
    console.error("list-disease-ex-active-at failed", error);
    return NextResponse.json({ error: "Failed to list active diseases" }, { status: 500 });
  }
}
