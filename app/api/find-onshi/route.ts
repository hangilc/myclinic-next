import { NextResponse, type NextRequest } from "next/server";

import { BadRequestError, requirePositiveIntParam } from "@/lib/server/params";
import { UtilityOperationError, findOnshi } from "@/lib/server/utility-service";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  try {
    const visitId = requirePositiveIntParam(request.nextUrl.searchParams, "visit-id");
    const onshi = await findOnshi(visitId);
    return NextResponse.json(onshi);
  } catch (error) {
    if (error instanceof BadRequestError) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }
    if (error instanceof UtilityOperationError) {
      return NextResponse.json({ error: error.message }, { status: 503 });
    }
    console.error("find-onshi failed", error);
    return NextResponse.json({ error: "Failed to find onshi" }, { status: 500 });
  }
}
