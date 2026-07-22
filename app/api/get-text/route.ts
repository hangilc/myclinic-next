import { NextResponse, type NextRequest } from "next/server";

import { NotFoundError } from "@/lib/server/patient-service";
import { BadRequestError, requirePositiveIntParam } from "@/lib/server/params";
import { getTextById } from "@/lib/server/visit-service";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  try {
    const textId = requirePositiveIntParam(request.nextUrl.searchParams, "text-id");
    const text = await getTextById(textId);
    return NextResponse.json(text);
  } catch (error) {
    if (error instanceof BadRequestError) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }
    if (error instanceof NotFoundError) {
      return NextResponse.json({ error: error.message }, { status: 404 });
    }
    console.error("get-text failed", error);
    return NextResponse.json({ error: "Failed to get text" }, { status: 500 });
  }
}
