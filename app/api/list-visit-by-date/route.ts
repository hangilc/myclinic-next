import { NextResponse, type NextRequest } from "next/server";

import { listVisitByDate } from "@/lib/server/visit-service";
import {
  BadRequestError,
  requireQueryParam
} from "@/lib/server/params";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  const params = request.nextUrl.searchParams;
  try {
    const date = requireQueryParam(params, "at");
    const visits = await listVisitByDate(date);
    return NextResponse.json(visits);
  } catch (error) {
    if (error instanceof BadRequestError) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }
    console.error("list-visit-by-date failed", error);
    return NextResponse.json(
      { error: "Failed to list visits" },
      { status: 500 }
    );
  }
}
