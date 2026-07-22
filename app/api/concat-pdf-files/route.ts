import { readFile, writeFile } from "fs/promises";
import path from "path";

import { NextResponse, type NextRequest } from "next/server";
import { PDFDocument } from "pdf-lib";

import { BadRequestError, requireQueryParam } from "@/lib/server/params";
import { FileOperationError, requirePortalTmpDir } from "@/lib/server/file-service";

export const dynamic = "force-dynamic";

function ensureSafeFileName(fileName: string): void {
  if (fileName.includes("/") || fileName.includes("\\")) {
    throw new FileOperationError("invalid file name");
  }
}

// POST (not GET): writes a merged PDF to disk.
// Port of ConcatPdfFiles() in myclinic-go-server/pdf.go — concatenates the
// given portal-tmp PDFs (in order) into out-file within the same directory.
export async function POST(request: NextRequest) {
  try {
    const outFile = requireQueryParam(request.nextUrl.searchParams, "out-file");
    ensureSafeFileName(outFile);

    const files = await request.json();
    if (!Array.isArray(files) || files.length === 0) {
      return NextResponse.json({ error: "Body must be a non-empty JSON array of file names" }, { status: 400 });
    }

    const dir = requirePortalTmpDir();
    const merged = await PDFDocument.create();
    for (const file of files) {
      if (typeof file !== "string") {
        return NextResponse.json({ error: "file names must be strings" }, { status: 400 });
      }
      ensureSafeFileName(file);
      const src = await PDFDocument.load(await readFile(path.join(dir, file)));
      const pages = await merged.copyPages(src, src.getPageIndices());
      pages.forEach((page) => merged.addPage(page));
    }

    await writeFile(path.join(dir, outFile), await merged.save());
    return NextResponse.json(true);
  } catch (error) {
    if (error instanceof BadRequestError) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }
    if (error instanceof FileOperationError) {
      return NextResponse.json({ error: error.message }, { status: 503 });
    }
    console.error("concat-pdf-files failed", error);
    return NextResponse.json({ error: "Failed to concatenate PDFs" }, { status: 500 });
  }
}
