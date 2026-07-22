import { NextResponse, type NextRequest } from "next/server";
import { BadRequestError, requirePositiveIntParam } from "@/lib/server/params";
import { kouhiUsage } from "@/lib/server/hoken-service";
export const dynamic = "force-dynamic";
export async function GET(request: NextRequest) {
  try {
    const id = requirePositiveIntParam(request.nextUrl.searchParams, "kouhi-id");
    return NextResponse.json(await kouhiUsage(id));
  } catch (error) {
    if (error instanceof BadRequestError) return NextResponse.json({ error: error.message }, { status: 400 });
    console.error("kouhi-usage failed", error);
    return NextResponse.json({ error: "Failed to load usage" }, { status: 500 });
  }
}
