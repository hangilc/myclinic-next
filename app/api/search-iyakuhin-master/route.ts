import { NextResponse, type NextRequest } from "next/server";

import {
  BadRequestError,
  requireQueryParam
} from "@/lib/server/params";
import { searchIyakuhinMaster } from "@/lib/server/master-service";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  try {
    const params = request.nextUrl.searchParams;
    const text = requireQueryParam(params, "text");
    const at = requireQueryParam(params, "at");
    const result = await searchIyakuhinMaster(text, at);
    return NextResponse.json(result);
  } catch (error) {
    if (error instanceof BadRequestError) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }
    console.error("search-iyakuhin-master failed", error);
    return NextResponse.json(
      { error: "Failed to search iyakuhin master" },
      { status: 500 }
    );
  }
}
