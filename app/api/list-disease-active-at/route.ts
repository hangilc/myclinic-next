import { NextResponse, type NextRequest } from "next/server";

import {
  BadRequestError,
  requirePositiveIntParam,
  requireQueryParam
} from "@/lib/server/params";
import { ClinicalOperationError, listDiseaseActiveAt } from "@/lib/server/clinical-service";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  try {
    const params = request.nextUrl.searchParams;
    const patientId = requirePositiveIntParam(params, "patient-id");
    const from = requireQueryParam(params, "from");
    const upto = requireQueryParam(params, "upto");
    const result = await listDiseaseActiveAt(patientId, from, upto);
    return NextResponse.json(result);
  } catch (error) {
    if (error instanceof BadRequestError) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }
    if (error instanceof ClinicalOperationError) {
      return NextResponse.json({ error: error.message }, { status: 503 });
    }
    console.error("list-disease-active-at failed", error);
    return NextResponse.json({ error: "Failed to list active diseases" }, { status: 500 });
  }
}
