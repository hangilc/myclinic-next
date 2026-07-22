import { NextResponse, type NextRequest } from "next/server";

import { BadRequestError, requireQueryParam } from "@/lib/server/params";
import { FileOperationError, decodeBase64ToFile } from "@/lib/server/file-service";

export const dynamic = "force-dynamic";

export async function POST(request: NextRequest) {
  try {
    const fileName = requireQueryParam(request.nextUrl.searchParams, "file-name");
    const bodyBase64 = await request.text();
    await decodeBase64ToFile(fileName, bodyBase64);
    return NextResponse.json(true);
  } catch (error) {
    if (error instanceof BadRequestError) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }
    if (error instanceof FileOperationError) {
      return NextResponse.json({ error: error.message }, { status: 503 });
    }
    console.error("decode-base64-to-file failed", error);
    return NextResponse.json({ error: "Failed to decode base64" }, { status: 500 });
  }
}
