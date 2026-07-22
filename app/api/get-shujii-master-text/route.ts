import { NextResponse, type NextRequest } from "next/server";

import { BadRequestError, requirePositiveIntParam } from "@/lib/server/params";
import { NotFoundError } from "@/lib/server/patient-service";
import { UtilityOperationError, getShujiiMasterText } from "@/lib/server/utility-service";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  try {
    const patientId = requirePositiveIntParam(request.nextUrl.searchParams, "patient-id");
    const text = await getShujiiMasterText(patientId);
    return new NextResponse(text, {
      status: 200,
      headers: { "Content-Type": "text/plain; charset=utf-8" }
    });
  } catch (error) {
    if (error instanceof BadRequestError) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }
    if (error instanceof NotFoundError) {
      return NextResponse.json({ error: error.message }, { status: 404 });
    }
    if (error instanceof UtilityOperationError) {
      return NextResponse.json({ error: error.message }, { status: 503 });
    }
    console.error("get-shujii-master-text failed", error);
    return NextResponse.json({ error: "Failed to read shujii master text" }, { status: 500 });
  }
}
