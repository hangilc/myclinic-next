import { NextResponse, type NextRequest } from "next/server";

import { BadRequestError, requireQueryParam } from "@/lib/server/params";
import { UtilityOperationError, searchShohouSample } from "@/lib/server/utility-service";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  try {
    const text = requireQueryParam(request.nextUrl.searchParams, "text");
    const result = await searchShohouSample(text);
    return NextResponse.json(result);
  } catch (error) {
    if (error instanceof BadRequestError) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }
    if (error instanceof UtilityOperationError) {
      return NextResponse.json({ error: error.message }, { status: 503 });
    }
    console.error("search-shohou-sample failed", error);
    return NextResponse.json({ error: "Failed to search shohou sample" }, { status: 500 });
  }
}
