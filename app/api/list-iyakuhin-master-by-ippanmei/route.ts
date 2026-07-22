import { NextResponse, type NextRequest } from "next/server";

import {
  BadRequestError,
  requireQueryParam
} from "@/lib/server/params";
import { listIyakuhinMasterByIppanmei } from "@/lib/server/master-service";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  try {
    const params = request.nextUrl.searchParams;
    const ippanmei = requireQueryParam(params, "ippanmei");
    const at = requireQueryParam(params, "at");
    const result = await listIyakuhinMasterByIppanmei(ippanmei, at);
    return NextResponse.json(result);
  } catch (error) {
    if (error instanceof BadRequestError) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }
    console.error("list-iyakuhin-master-by-ippanmei failed", error);
    return NextResponse.json(
      { error: "Failed to list iyakuhin master" },
      { status: 500 }
    );
  }
}
