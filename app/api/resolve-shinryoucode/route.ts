import { NextResponse, type NextRequest } from "next/server";

import {
  BadRequestError,
  requirePositiveIntParam,
  requireQueryParam
} from "@/lib/server/params";
import { resolveShinryoucode } from "@/lib/server/master-service";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  try {
    const params = request.nextUrl.searchParams;
    const shinryoucode = requirePositiveIntParam(params, "shinryoucode");
    const at = requireQueryParam(params, "at");
    const result = await resolveShinryoucode(shinryoucode, at);
    return NextResponse.json(result);
  } catch (error) {
    if (error instanceof BadRequestError) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }
    console.error("resolve-shinryoucode failed", error);
    return NextResponse.json(
      { error: "Failed to resolve shinryoucode" },
      { status: 500 }
    );
  }
}
