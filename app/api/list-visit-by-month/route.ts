import { NextResponse, type NextRequest } from "next/server";

import { BadRequestError, requirePositiveIntParam } from "@/lib/server/params";
import { listVisitByMonth } from "@/lib/server/visit-service";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  try {
    const params = request.nextUrl.searchParams;
    const year = requirePositiveIntParam(params, "year");
    const month = requirePositiveIntParam(params, "month");
    const visits = await listVisitByMonth(year, month);
    return NextResponse.json(visits);
  } catch (error) {
    if (error instanceof BadRequestError) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }
    console.error("list-visit-by-month failed", error);
    return NextResponse.json(
      { error: "Failed to list visits by month" },
      { status: 500 }
    );
  }
}
