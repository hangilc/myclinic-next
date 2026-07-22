import { NextResponse, type NextRequest } from "next/server";

import {
  BadRequestError,
  requireNonNegativeIntParam,
  requirePositiveIntParam,
  requireQueryParam
} from "@/lib/server/params";
import { MiscOperationError, searchTextForPatient } from "@/lib/server/misc-service";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  try {
    const params = request.nextUrl.searchParams;
    const text = requireQueryParam(params, "text");
    const patientId = requirePositiveIntParam(params, "patient-id");
    const limit = requirePositiveIntParam(params, "limit");
    const offset = requireNonNegativeIntParam(params, "offset");
    return NextResponse.json(await searchTextForPatient(text, patientId, limit, offset));
  } catch (error) {
    if (error instanceof BadRequestError) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }
    if (error instanceof MiscOperationError) {
      return NextResponse.json({ error: error.message }, { status: 503 });
    }
    console.error("search-text-for-patient failed", error);
    return NextResponse.json({ error: "Failed to search text" }, { status: 500 });
  }
}
