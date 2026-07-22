import { NextResponse, type NextRequest } from "next/server";

import { BadRequestError, requireQueryParam } from "@/lib/server/params";
import { ClinicalOperationError, searchByoumeiMaster } from "@/lib/server/clinical-service";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  try {
    const params = request.nextUrl.searchParams;
    const text = requireQueryParam(params, "text");
    const at = requireQueryParam(params, "at");
    const result = await searchByoumeiMaster(text, at);
    return NextResponse.json(result);
  } catch (error) {
    if (error instanceof BadRequestError) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }
    if (error instanceof ClinicalOperationError) {
      return NextResponse.json({ error: error.message }, { status: 503 });
    }
    console.error("search-byoumei-master failed", error);
    return NextResponse.json({ error: "Failed to search byoumei master" }, { status: 500 });
  }
}
