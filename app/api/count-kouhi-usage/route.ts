import { NextResponse, type NextRequest } from "next/server";
import { BadRequestError, requirePositiveIntParam } from "@/lib/server/params";
import { countKouhiUsage } from "@/lib/server/hoken-service";
export const dynamic = "force-dynamic";
export async function GET(request: NextRequest) {
  try {
    const id = requirePositiveIntParam(request.nextUrl.searchParams, "kouhi-id");
    return NextResponse.json(await countKouhiUsage(id));
  } catch (error) {
    if (error instanceof BadRequestError) return NextResponse.json({ error: error.message }, { status: 400 });
    console.error("count-kouhi-usage failed", error);
    return NextResponse.json({ error: "Failed to count usage" }, { status: 500 });
  }
}
