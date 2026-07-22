import { NextResponse, type NextRequest } from "next/server";

import { BadRequestError, requirePositiveIntParam } from "@/lib/server/params";
import { MiscOperationError, listMishuuForPatient } from "@/lib/server/misc-service";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  try {
    const params = request.nextUrl.searchParams;
    const patientId = requirePositiveIntParam(params, "patient-id");
    const nVisits = requirePositiveIntParam(params, "n-visits");
    return NextResponse.json(await listMishuuForPatient(patientId, nVisits));
  } catch (error) {
    if (error instanceof BadRequestError) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }
    if (error instanceof MiscOperationError) {
      return NextResponse.json({ error: error.message }, { status: 503 });
    }
    console.error("list-mishuu-for-patient failed", error);
    return NextResponse.json({ error: "Failed to list mishuu" }, { status: 500 });
  }
}
