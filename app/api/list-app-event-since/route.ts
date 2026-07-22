import { NextResponse, type NextRequest } from "next/server";

import {
  BadRequestError,
  requireNonNegativeIntParam
} from "@/lib/server/params";
import { listAppEventSince } from "@/lib/server/visit-service";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  try {
    const from = requireNonNegativeIntParam(request.nextUrl.searchParams, "from");
    const result = await listAppEventSince(from);
    return NextResponse.json(result);
  } catch (error) {
    if (error instanceof BadRequestError) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }
    console.error("list-app-event-since failed", error);
    return NextResponse.json(
      { error: "Failed to list app events" },
      { status: 500 }
    );
  }
}
