import { NextResponse, type NextRequest } from "next/server";

import { setConfigValue } from "@/lib/server/config-service";
import { withTransaction } from "@/lib/server/database";
import {
  BadRequestError,
  requireQueryParam
} from "@/lib/server/params";

export const dynamic = "force-dynamic";

export async function POST(request: NextRequest) {
  const params = request.nextUrl.searchParams;
  try {
    const name = requireQueryParam(params, "name");
    const rawBody = await request.text();
    await withTransaction((conn) => setConfigValue(name, rawBody, conn));
    return NextResponse.json(true);
  } catch (error) {
    if (error instanceof BadRequestError) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }
    console.error("set-config failed", error);
    return NextResponse.json(
      { error: "Failed to save config" },
      { status: 500 }
    );
  }
}
