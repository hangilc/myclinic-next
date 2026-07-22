import { NextResponse, type NextRequest } from "next/server";

import {
  BadRequestError,
  requireQueryParam
} from "@/lib/server/params";
import { findIyakuhinMasterByName } from "@/lib/server/master-service";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  try {
    const params = request.nextUrl.searchParams;
    const name = requireQueryParam(params, "name");
    const at = requireQueryParam(params, "at");
    const result = await findIyakuhinMasterByName(name, at);
    return NextResponse.json(result);
  } catch (error) {
    if (error instanceof BadRequestError) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }
    console.error("find-iyakuhin-master-by-name failed", error);
    return NextResponse.json(
      { error: "Failed to find iyakuhin master" },
      { status: 500 }
    );
  }
}
