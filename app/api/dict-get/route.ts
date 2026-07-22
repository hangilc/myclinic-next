import { NextResponse, type NextRequest } from "next/server";

import { BadRequestError, requireQueryParam } from "@/lib/server/params";
import { UtilityOperationError, dictGet } from "@/lib/server/utility-service";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  try {
    const key = requireQueryParam(request.nextUrl.searchParams, "key");
    const value = await dictGet(key);
    return NextResponse.json(value);
  } catch (error) {
    if (error instanceof BadRequestError) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }
    if (error instanceof UtilityOperationError) {
      return NextResponse.json({ error: error.message }, { status: 503 });
    }
    console.error("dict-get failed", error);
    return NextResponse.json({ error: "Failed to read dict value" }, { status: 500 });
  }
}
