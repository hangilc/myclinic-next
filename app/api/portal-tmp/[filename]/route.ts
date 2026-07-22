import { readFile } from "fs/promises";
import path from "path";

import { NextResponse } from "next/server";

import { FileOperationError, requirePortalTmpDir } from "@/lib/server/file-service";

export const dynamic = "force-dynamic";

function ensureSafeFileName(fileName: string): void {
  if (fileName.includes("/") || fileName.includes("\\")) {
    throw new FileOperationError("invalid file name");
  }
}

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ filename: string }> }
) {
  try {
    const { filename } = await params;
    ensureSafeFileName(filename);

    const filePath = path.join(requirePortalTmpDir(), filename);
    const data = await readFile(filePath);

    return new NextResponse(data, {
      status: 200,
      headers: {
        "Content-Type": "application/pdf",
        "Content-Disposition": `inline; filename="${filename}"`,
      },
    });
  } catch (error) {
    if (error instanceof FileOperationError) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }
    if (
      error &&
      typeof error === "object" &&
      "code" in error &&
      (error as NodeJS.ErrnoException).code === "ENOENT"
    ) {
      return NextResponse.json({ error: "File not found" }, { status: 404 });
    }
    console.error("portal-tmp file serving failed", error);
    return NextResponse.json({ error: "Failed to serve file" }, { status: 500 });
  }
}
