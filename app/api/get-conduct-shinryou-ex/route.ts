import { NextResponse, type NextRequest } from "next/server";

import { BadRequestError, requirePositiveIntParam } from "@/lib/server/params";
import { ClinicalOperationError, getConductShinryouEx } from "@/lib/server/clinical-service";
import { NotFoundError } from "@/lib/server/patient-service";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  try {
    const conductShinryouId = requirePositiveIntParam(
      request.nextUrl.searchParams,
      "conduct-shinryou-id"
    );
    const result = await getConductShinryouEx(conductShinryouId);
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
    console.error("get-conduct-shinryou-ex failed", error);
    return NextResponse.json({ error: "Failed to get conduct shinryou ex" }, { status: 500 });
  }
}
