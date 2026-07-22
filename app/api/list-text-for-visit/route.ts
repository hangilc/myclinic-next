import { NextResponse, type NextRequest } from "next/server";

import { BadRequestError, requirePositiveIntParam } from "@/lib/server/params";
import { listTextForVisit } from "@/lib/server/visit-service";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  try {
    const visitId = requirePositiveIntParam(request.nextUrl.searchParams, "visit-id");
    const texts = await listTextForVisit(visitId);
    return NextResponse.json(texts);
  } catch (error) {
    if (error instanceof BadRequestError) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }
    console.error("list-text-for-visit failed", error);
    return NextResponse.json({ error: "Failed to list texts" }, { status: 500 });
  }
}
