import { NextResponse, type NextRequest } from "next/server";

import { appointHistoryAt } from "@/lib/server/appoint-service";
import { BadRequestError, requirePositiveIntParam } from "@/lib/server/params";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  try {
    const appointTimeId = requirePositiveIntParam(
      request.nextUrl.searchParams,
      "appoint-time-id"
    );
    return NextResponse.json(await appointHistoryAt(appointTimeId));
  } catch (error) {
    if (error instanceof BadRequestError) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }
    console.error("appoint-history-at failed", error);
    return NextResponse.json({ error: "Failed to load appoint history" }, { status: 500 });
  }
}
