import { NextResponse, type NextRequest } from "next/server";

import { getConfigValue } from "@/lib/server/config-service";
import {
  BadRequestError,
  requireQueryParam
} from "@/lib/server/params";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  const params = request.nextUrl.searchParams;
  try {
    const name = requireQueryParam(params, "name");
    const value = await getConfigValue(name);
    return NextResponse.json(value);
  } catch (error) {
    if (error instanceof BadRequestError) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }
    console.error("get-config failed", error);
    return NextResponse.json(
      { error: "Failed to load config" },
      { status: 500 }
    );
  }
}
