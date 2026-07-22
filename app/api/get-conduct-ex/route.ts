import { NextResponse, type NextRequest } from "next/server";

import { BadRequestError, requirePositiveIntParam } from "@/lib/server/params";
import { ClinicalOperationError, getConductEx } from "@/lib/server/clinical-service";
import { NotFoundError } from "@/lib/server/patient-service";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  try {
    const conductId = requirePositiveIntParam(request.nextUrl.searchParams, "conduct-id");
    const result = await getConductEx(conductId);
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
    console.error("get-conduct-ex failed", error);
    return NextResponse.json({ error: "Failed to get conduct ex" }, { status: 500 });
  }
}
