import { NextResponse, type NextRequest } from "next/server";
import { readFile } from "fs/promises";
import { BadRequestError, requirePositiveIntParam, requireQueryParam } from "@/lib/server/params";
import { FileOperationError, getPatientImagePath } from "@/lib/server/file-service";

export const dynamic = "force-dynamic";

const MIME_TYPES: Record<string, string> = {
  jpg: "image/jpeg",
  jpeg: "image/jpeg",
  png: "image/png",
  gif: "image/gif",
  bmp: "image/bmp",
  webp: "image/webp",
  pdf: "application/pdf",
  tif: "image/tiff",
  tiff: "image/tiff",
};

export async function GET(request: NextRequest) {
  try {
    const params = request.nextUrl.searchParams;
    const patientId = requirePositiveIntParam(params, "patient-id");
    const fileName = requireQueryParam(params, "file-name");
    const filePath = await getPatientImagePath(patientId, fileName);
    const data = await readFile(filePath);
    const ext = fileName.split(".").pop()?.toLowerCase() ?? "";
    const contentType = MIME_TYPES[ext] ?? "application/octet-stream";
    return new NextResponse(data, {
      headers: {
        "Content-Type": contentType,
        "Cache-Control": "no-cache",
      },
    });
  } catch (error) {
    if (error instanceof BadRequestError) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }
    if (error instanceof FileOperationError) {
      return NextResponse.json({ error: error.message }, { status: 503 });
    }
    return NextResponse.json({ error: "File not found" }, { status: 404 });
  }
}
