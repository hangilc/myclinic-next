import { NextResponse, type NextRequest } from "next/server";

import { BadRequestError, requirePositiveIntParam } from "@/lib/server/params";
import { FileOperationError, uploadPatientImage } from "@/lib/server/file-service";

export const dynamic = "force-dynamic";

export async function POST(request: NextRequest) {
  try {
    const patientId = requirePositiveIntParam(request.nextUrl.searchParams, "patient-id");
    const form = await request.formData();
    await uploadPatientImage(patientId, form);
    return NextResponse.json(true);
  } catch (error) {
    if (error instanceof BadRequestError) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }
    if (error instanceof FileOperationError) {
      return NextResponse.json({ error: error.message }, { status: 503 });
    }
    console.error("upload-patient-image failed", error);
    return NextResponse.json({ error: "Failed to upload patient image" }, { status: 500 });
  }
}
