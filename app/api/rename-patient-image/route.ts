import { NextResponse, type NextRequest } from "next/server";

import {
  BadRequestError,
  requirePositiveIntParam,
  requireQueryParam
} from "@/lib/server/params";
import { FileOperationError, renamePatientImage } from "@/lib/server/file-service";

export const dynamic = "force-dynamic";

// POST (not GET): this renames a file on disk (a mutation), so it must not be
// exposed as a GET — browsers may prefetch or transparently retry GETs.
export async function POST(request: NextRequest) {
  try {
    const params = request.nextUrl.searchParams;
    const patientId = requirePositiveIntParam(params, "patient-id");
    const src = requireQueryParam(params, "src");
    const dst = requireQueryParam(params, "dst");
    await renamePatientImage(patientId, src, dst);
    return NextResponse.json(true);
  } catch (error) {
    if (error instanceof BadRequestError) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }
    if (error instanceof FileOperationError) {
      return NextResponse.json({ error: error.message }, { status: 503 });
    }
    console.error("rename-patient-image failed", error);
    return NextResponse.json({ error: "Failed to rename patient image" }, { status: 500 });
  }
}
