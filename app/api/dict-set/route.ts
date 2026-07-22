import { NextResponse, type NextRequest } from "next/server";

import { BadRequestError, requireQueryParam } from "@/lib/server/params";
import { UtilityOperationError, dictSet } from "@/lib/server/utility-service";

export const dynamic = "force-dynamic";

// POST (not GET): mutation endpoint; a GET write invites browser prefetch/retry.
export async function POST(request: NextRequest) {
  try {
    const key = requireQueryParam(request.nextUrl.searchParams, "key");
    const value = requireQueryParam(request.nextUrl.searchParams, "value");
    await dictSet(key, value);
    return NextResponse.json(true);
  } catch (error) {
    if (error instanceof BadRequestError) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }
    if (error instanceof UtilityOperationError) {
      return NextResponse.json({ error: error.message }, { status: 503 });
    }
    console.error("dict-set failed", error);
    return NextResponse.json({ error: "Failed to save dict value" }, { status: 500 });
  }
}
