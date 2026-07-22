import { NextResponse, type NextRequest } from "next/server";

import { BadRequestError, requirePositiveIntParam } from "@/lib/server/params";
import { ClinicalOperationError, findConduct } from "@/lib/server/clinical-service";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  try {
    const conductId = requirePositiveIntParam(request.nextUrl.searchParams, "conduct-id");
    const result = await findConduct(conductId);
    return NextResponse.json(result);
  } catch (error) {
    if (error instanceof BadRequestError) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }
    if (error instanceof ClinicalOperationError) {
      return NextResponse.json({ error: error.message }, { status: 503 });
    }
    console.error("find-conduct failed", error);
    return NextResponse.json({ error: "Failed to find conduct" }, { status: 500 });
  }
}
