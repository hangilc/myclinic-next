import { NextResponse, type NextRequest } from "next/server";

import { listRecentVisitFull } from "@/lib/server/visit-service";
import { BadRequestError } from "@/lib/server/params";

export const dynamic = "force-dynamic";

function parseOffset(value: string | null): number {
  const parsed = Number(value);
  if (!Number.isInteger(parsed) || parsed < 0) {
    throw new BadRequestError("offset must be a non-negative integer");
  }
  return parsed;
}

function parseCount(value: string | null): number {
  const parsed = Number(value);
  if (!Number.isInteger(parsed) || parsed <= 0) {
    throw new BadRequestError("count must be a positive integer");
  }
  return parsed;
}

export async function GET(request: NextRequest) {
  const params = request.nextUrl.searchParams;
  try {
    const offset = parseOffset(params.get("offset"));
    const count = parseCount(params.get("count"));
    const records = await listRecentVisitFull(offset, count);
    const response = records.map(({ visit, patient }) => [visit, patient]);
    return NextResponse.json(response);
  } catch (error) {
    if (error instanceof BadRequestError) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }
    console.error("list-recent-visit-full failed", error);
    return NextResponse.json(
      { error: "Failed to load recent visits" },
      { status: 500 }
    );
  }
}
