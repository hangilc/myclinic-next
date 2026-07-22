import { NextResponse, type NextRequest } from "next/server";

import { BadRequestError, requireQueryParam } from "@/lib/server/params";
import { MiscOperationError, listPatientByOnshiName } from "@/lib/server/misc-service";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  try {
    const text = requireQueryParam(request.nextUrl.searchParams, "text");
    return NextResponse.json(await listPatientByOnshiName(text));
  } catch (error) {
    if (error instanceof BadRequestError) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }
    if (error instanceof MiscOperationError) {
      return NextResponse.json({ error: error.message }, { status: 503 });
    }
    console.error("list-patient-by-onshi-name failed", error);
    return NextResponse.json({ error: "Failed to list patients" }, { status: 500 });
  }
}
