import { NextResponse, type NextRequest } from "next/server";

import { listAppointEvents } from "@/lib/server/appoint-service";
import {
  BadRequestError,
  requireNonNegativeIntParam,
  requirePositiveIntParam
} from "@/lib/server/params";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  try {
    const params = request.nextUrl.searchParams;
    const offset = requireNonNegativeIntParam(params, "offset");
    const limit = requirePositiveIntParam(params, "limit");
    return NextResponse.json(await listAppointEvents(offset, limit));
  } catch (error) {
    if (error instanceof BadRequestError) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }
    console.error("list-appoint-events failed", error);
    return NextResponse.json({ error: "Failed to list appoint events" }, { status: 500 });
  }
}
