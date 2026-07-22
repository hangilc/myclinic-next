import { NextResponse, type NextRequest } from "next/server";

import { BadRequestError, requirePositiveIntParam, requireQueryParam } from "@/lib/server/params";
import { FileOperationError, savePatientImage } from "@/lib/server/file-service";

export const dynamic = "force-dynamic";

export async function POST(request: NextRequest) {
  try {
    const params = request.nextUrl.searchParams;
    const patientId = requirePositiveIntParam(params, "patient-id");
    const fileName = requireQueryParam(params, "file-name");
    const content = await request.arrayBuffer();
    await savePatientImage(patientId, fileName, content);
    return NextResponse.json(true);
  } catch (error) {
    if (error instanceof BadRequestError) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }
    if (error instanceof FileOperationError) {
      return NextResponse.json({ error: error.message }, { status: 503 });
    }
    console.error("save-patient-image failed", error);
    return NextResponse.json({ error: "Failed to save patient image" }, { status: 500 });
  }
}
