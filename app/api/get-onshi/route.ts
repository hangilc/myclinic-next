import { NextResponse, type NextRequest } from "next/server";

import { BadRequestError, requirePositiveIntParam } from "@/lib/server/params";
import { NotFoundError } from "@/lib/server/patient-service";
import { UtilityOperationError, getOnshi } from "@/lib/server/utility-service";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  try {
    const visitId = requirePositiveIntParam(request.nextUrl.searchParams, "visit-id");
    const onshi = await getOnshi(visitId);
    return NextResponse.json(onshi);
  } catch (error) {
    if (error instanceof BadRequestError) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }
    if (error instanceof NotFoundError) {
      return NextResponse.json({ error: error.message }, { status: 404 });
    }
    if (error instanceof UtilityOperationError) {
      return NextResponse.json({ error: error.message }, { status: 503 });
    }
    console.error("get-onshi failed", error);
    return NextResponse.json({ error: "Failed to get onshi" }, { status: 500 });
  }
}
