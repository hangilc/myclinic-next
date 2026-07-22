import { NextResponse, type NextRequest } from "next/server";

import { BadRequestError, requireQueryParam } from "@/lib/server/params";
import { FileOperationError, deletePortalTmpFile } from "@/lib/server/file-service";

export const dynamic = "force-dynamic";

// POST (not GET): mutation endpoint; a GET write invites browser prefetch/retry.
export async function POST(request: NextRequest) {
  try {
    const fileName = requireQueryParam(request.nextUrl.searchParams, "file-name");
    await deletePortalTmpFile(fileName);
    return NextResponse.json(true);
  } catch (error) {
    if (error instanceof BadRequestError) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }
    if (error instanceof FileOperationError) {
      return NextResponse.json({ error: error.message }, { status: 503 });
    }
    console.error("delete-portal-tmp-file failed", error);
    return NextResponse.json({ error: "Failed to delete tmp file" }, { status: 500 });
  }
}
