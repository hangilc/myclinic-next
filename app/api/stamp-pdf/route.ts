import { NextResponse, type NextRequest } from "next/server";

import { BadRequestError, requireQueryParam } from "@/lib/server/params";
import { FileOperationError } from "@/lib/server/file-service";
import { stampPdf } from "@/lib/server/pdf-stamp";

export const dynamic = "force-dynamic";

// POST (not GET): mutates a file on disk in place.
export async function POST(request: NextRequest) {
  try {
    const fileName = requireQueryParam(request.nextUrl.searchParams, "file-name");
    const stamp = requireQueryParam(request.nextUrl.searchParams, "stamp");
    await stampPdf(fileName, stamp);
    return NextResponse.json(true);
  } catch (error) {
    if (error instanceof BadRequestError) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }
    if (error instanceof FileOperationError) {
      return NextResponse.json({ error: error.message }, { status: 503 });
    }
    console.error("stamp-pdf failed", error);
    return NextResponse.json({ error: "Failed to stamp PDF" }, { status: 500 });
  }
}
