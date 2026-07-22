import { readFile, writeFile, mkdir } from "fs/promises";
import path from "path";

import { NextResponse, type NextRequest } from "next/server";

import { BadRequestError, requireQueryParam } from "@/lib/server/params";
import { FileOperationError, requirePortalTmpDir } from "@/lib/server/file-service";
import { drawerToPdf } from "@/lib/drawer/drawer-pdf";

export const dynamic = "force-dynamic";

function ensureSafeFileName(fileName: string): void {
  if (fileName.includes("/") || fileName.includes("\\")) {
    throw new FileOperationError("invalid file name");
  }
}

async function loadFonts() {
  const fontsDir = path.join(process.cwd(), "public", "fonts");
  const [mincho, gothic] = await Promise.all([
    readFile(path.join(fontsDir, "ipam.ttf")),
    readFile(path.join(fontsDir, "ipag.ttf")),
  ]);
  return {
    mincho: new Uint8Array(mincho),
    gothic: new Uint8Array(gothic),
  };
}

export async function POST(request: NextRequest) {
  try {
    const paperSize = requireQueryParam(request.nextUrl.searchParams, "paper-size");
    const fileName = requireQueryParam(request.nextUrl.searchParams, "file-name");
    ensureSafeFileName(fileName);

    const opsList = await request.json();
    if (!Array.isArray(opsList)) {
      return NextResponse.json({ error: "Body must be a JSON array of pages" }, { status: 400 });
    }

    const fontData = await loadFonts();
    const pdfBytes = await drawerToPdf(opsList, paperSize, fontData);

    const outDir = requirePortalTmpDir();
    await mkdir(outDir, { recursive: true });
    await writeFile(path.join(outDir, fileName), pdfBytes);

    return NextResponse.json(true);
  } catch (error) {
    if (error instanceof BadRequestError) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }
    if (error instanceof FileOperationError) {
      return NextResponse.json({ error: error.message }, { status: 503 });
    }
    console.error("create-multi-page-pdf-file failed", error);
    return NextResponse.json({ error: "Failed to create PDF" }, { status: 500 });
  }
}
