import { NextResponse, type NextRequest } from "next/server";

import { BadRequestError, requireQueryParam } from "@/lib/server/params";
import { UtilityOperationError, selectUsageMasterByUsageName } from "@/lib/server/utility-service";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  try {
    const name = requireQueryParam(request.nextUrl.searchParams, "name");
    const result = await selectUsageMasterByUsageName(name);
    return NextResponse.json(result);
  } catch (error) {
    if (error instanceof BadRequestError) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }
    if (error instanceof UtilityOperationError) {
      return NextResponse.json({ error: error.message }, { status: 503 });
    }
    console.error("select-usage-master-by-usage-name failed", error);
    return NextResponse.json({ error: "Failed to select usage master" }, { status: 500 });
  }
}
