import { NextResponse, type NextRequest } from "next/server";
import { BadRequestError, requirePositiveIntParam } from "@/lib/server/params";
import { countShahokokuhoUsage } from "@/lib/server/hoken-service";
export const dynamic = "force-dynamic";
export async function GET(request: NextRequest) {
  try {
    const id = requirePositiveIntParam(request.nextUrl.searchParams, "shahokokuho-id");
    return NextResponse.json(await countShahokokuhoUsage(id));
  } catch (error) {
    if (error instanceof BadRequestError) return NextResponse.json({ error: error.message }, { status: 400 });
    console.error("count-shahokokuho-usage failed", error);
    return NextResponse.json({ error: "Failed to count usage" }, { status: 500 });
  }
}
