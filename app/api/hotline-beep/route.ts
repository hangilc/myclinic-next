import { NextResponse, type NextRequest } from "next/server";

import { BadRequestError, requireQueryParam } from "@/lib/server/params";
import { MiscOperationError, hotlineBeep } from "@/lib/server/misc-service";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  try {
    const recipient = requireQueryParam(request.nextUrl.searchParams, "recipient");
    await hotlineBeep(recipient);
    return NextResponse.json(true);
  } catch (error) {
    if (error instanceof BadRequestError) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }
    if (error instanceof MiscOperationError) {
      return NextResponse.json({ error: error.message }, { status: 503 });
    }
    console.error("hotline-beep failed", error);
    return NextResponse.json({ error: "Failed to send hotline beep" }, { status: 500 });
  }
}
