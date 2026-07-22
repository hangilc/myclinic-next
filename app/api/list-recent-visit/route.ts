import { NextResponse, type NextRequest } from "next/server";

import {
  BadRequestError,
  requireNonNegativeIntParam,
  requirePositiveIntParam
} from "@/lib/server/params";
import { listRecentVisit } from "@/lib/server/visit-service";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  try {
    const params = request.nextUrl.searchParams;
    const offset = requireNonNegativeIntParam(params, "offset");
    const count = requirePositiveIntParam(params, "count");
    const visits = await listRecentVisit(offset, count);
    return NextResponse.json(visits);
  } catch (error) {
    if (error instanceof BadRequestError) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }
    console.error("list-recent-visit failed", error);
    return NextResponse.json({ error: "Failed to list recent visits" }, { status: 500 });
  }
}
