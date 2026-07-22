import { NextResponse, type NextRequest } from "next/server";

import {
  BadRequestError,
  requirePositiveIntParam,
  requireQueryParam
} from "@/lib/server/params";
import { resolveKizaicode } from "@/lib/server/master-service";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  try {
    const params = request.nextUrl.searchParams;
    const kizaicode = requirePositiveIntParam(params, "kizaicode");
    const at = requireQueryParam(params, "at");
    const result = await resolveKizaicode(kizaicode, at);
    return NextResponse.json(result);
  } catch (error) {
    if (error instanceof BadRequestError) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }
    console.error("resolve-kizaicode failed", error);
    return NextResponse.json(
      { error: "Failed to resolve kizaicode" },
      { status: 500 }
    );
  }
}
