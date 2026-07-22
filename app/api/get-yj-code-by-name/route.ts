import { NextResponse, type NextRequest } from "next/server";

import { BadRequestError, requireQueryParam } from "@/lib/server/params";
import { UtilityOperationError, getYjCodeByName } from "@/lib/server/utility-service";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  try {
    const name = requireQueryParam(request.nextUrl.searchParams, "name");
    const result = await getYjCodeByName(name);
    return NextResponse.json(result);
  } catch (error) {
    if (error instanceof BadRequestError) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }
    if (error instanceof UtilityOperationError) {
      return NextResponse.json({ error: error.message }, { status: 503 });
    }
    console.error("get-yj-code-by-name failed", error);
    return NextResponse.json({ error: "Failed to get YJ code" }, { status: 500 });
  }
}
