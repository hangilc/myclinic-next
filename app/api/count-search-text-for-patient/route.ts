import { NextResponse, type NextRequest } from "next/server";

import {
  BadRequestError,
  requirePositiveIntParam,
  requireQueryParam
} from "@/lib/server/params";
import { MiscOperationError, countSearchTextForPatient } from "@/lib/server/misc-service";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  try {
    const params = request.nextUrl.searchParams;
    const patientId = requirePositiveIntParam(params, "patient-id");
    const text = requireQueryParam(params, "text");
    return NextResponse.json(await countSearchTextForPatient(text, patientId));
  } catch (error) {
    if (error instanceof BadRequestError) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }
    if (error instanceof MiscOperationError) {
      return NextResponse.json({ error: error.message }, { status: 503 });
    }
    console.error("count-search-text-for-patient failed", error);
    return NextResponse.json({ error: "Failed to count text" }, { status: 500 });
  }
}
