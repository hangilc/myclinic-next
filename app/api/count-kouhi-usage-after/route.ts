import { NextResponse, type NextRequest } from "next/server";
import { BadRequestError, requirePositiveIntParam, requireQueryParam } from "@/lib/server/params";
import { countKouhiUsageAfter } from "@/lib/server/hoken-service";
export const dynamic = "force-dynamic";
export async function GET(request: NextRequest) {
  try {
    const params = request.nextUrl.searchParams;
    const id = requirePositiveIntParam(params, "kouhi-id");
    const date = requireQueryParam(params, "date");
    return NextResponse.json(await countKouhiUsageAfter(id, date));
  } catch (error) {
    if (error instanceof BadRequestError) return NextResponse.json({ error: error.message }, { status: 400 });
    console.error("count-kouhi-usage-after failed", error);
    return NextResponse.json({ error: "Failed to count usage" }, { status: 500 });
  }
}
