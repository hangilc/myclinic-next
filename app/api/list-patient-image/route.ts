import { NextResponse, type NextRequest } from "next/server";

import { BadRequestError, requirePositiveIntParam } from "@/lib/server/params";
import { FileOperationError, listPatientImage } from "@/lib/server/file-service";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  try {
    const patientId = requirePositiveIntParam(request.nextUrl.searchParams, "patient-id");
    return NextResponse.json(await listPatientImage(patientId));
  } catch (error) {
    if (error instanceof BadRequestError) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }
    if (error instanceof FileOperationError) {
      return NextResponse.json({ error: error.message }, { status: 503 });
    }
    console.error("list-patient-image failed", error);
    return NextResponse.json({ error: "Failed to list patient images" }, { status: 500 });
  }
}
