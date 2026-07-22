import { NextResponse, type NextRequest } from "next/server";
import { BadRequestError, requirePositiveIntParam, requireQueryParam } from "@/lib/server/params";
import { countKoukikoureiUsageAfter } from "@/lib/server/hoken-service";
export const dynamic = "force-dynamic";
export async function GET(request: NextRequest) {
  try {
    const params = request.nextUrl.searchParams;
    const id = requirePositiveIntParam(params, "koukikourei-id");
    const date = requireQueryParam(params, "date");
    return NextResponse.json(await countKoukikoureiUsageAfter(id, date));
  } catch (error) {
    if (error instanceof BadRequestError) return NextResponse.json({ error: error.message }, { status: 400 });
    console.error("count-koukikourei-usage-after failed", error);
    return NextResponse.json({ error: "Failed to count usage" }, { status: 500 });
  }
}
