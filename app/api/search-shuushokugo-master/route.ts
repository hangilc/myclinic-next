import { NextResponse, type NextRequest } from "next/server";

import { BadRequestError, requireQueryParam } from "@/lib/server/params";
import { ClinicalOperationError, searchShuushokugoMaster } from "@/lib/server/clinical-service";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  try {
    const params = request.nextUrl.searchParams;
    const text = requireQueryParam(params, "text");
    requireQueryParam(params, "at");
    const result = await searchShuushokugoMaster(text);
    return NextResponse.json(result);
  } catch (error) {
    if (error instanceof BadRequestError) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }
    if (error instanceof ClinicalOperationError) {
      return NextResponse.json({ error: error.message }, { status: 503 });
    }
    console.error("search-shuushokugo-master failed", error);
    return NextResponse.json({ error: "Failed to search shuushokugo master" }, { status: 500 });
  }
}
