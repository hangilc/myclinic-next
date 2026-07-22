import { NextResponse, type NextRequest } from "next/server";

import { BadRequestError, requirePositiveIntParam } from "@/lib/server/params";
import { NotFoundError } from "@/lib/server/patient-service";
import { UtilityOperationError, saveShujiiMasterText } from "@/lib/server/utility-service";

export const dynamic = "force-dynamic";

export async function POST(request: NextRequest) {
  try {
    const patientId = requirePositiveIntParam(request.nextUrl.searchParams, "patient-id");
    const bodyText = await request.text();
    await saveShujiiMasterText(patientId, bodyText);
    return NextResponse.json(true);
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
    console.error("save-shujii-master-text failed", error);
    return NextResponse.json({ error: "Failed to save shujii master text" }, { status: 500 });
  }
}
