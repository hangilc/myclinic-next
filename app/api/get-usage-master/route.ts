import { NextResponse, type NextRequest } from "next/server";

import { BadRequestError, requireQueryParam } from "@/lib/server/params";
import { NotFoundError } from "@/lib/server/patient-service";
import { UtilityOperationError, getUsageMaster } from "@/lib/server/utility-service";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  try {
    const code = requireQueryParam(request.nextUrl.searchParams, "code");
    const result = await getUsageMaster(code);
    return NextResponse.json(result);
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
    console.error("get-usage-master failed", error);
    return NextResponse.json({ error: "Failed to get usage master" }, { status: 500 });
  }
}
