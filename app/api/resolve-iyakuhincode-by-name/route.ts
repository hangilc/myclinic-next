import { NextResponse, type NextRequest } from "next/server";

import {
  BadRequestError,
  requireQueryParam
} from "@/lib/server/params";
import { resolveIyakuhincodeByName } from "@/lib/server/master-service";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  try {
    const params = request.nextUrl.searchParams;
    const name = requireQueryParam(params, "name");
    const at = requireQueryParam(params, "at");
    const result = await resolveIyakuhincodeByName(name, at);
    return NextResponse.json(result);
  } catch (error) {
    if (error instanceof BadRequestError) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }
    console.error("resolve-iyakuhincode-by-name failed", error);
    return NextResponse.json(
      { error: "Failed to resolve iyakuhincode" },
      { status: 500 }
    );
  }
}
