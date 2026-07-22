import { NextResponse, type NextRequest } from "next/server";

import { BadRequestError, requirePositiveIntParam } from "@/lib/server/params";
import { UtilityOperationError, getRyouyouKeikakushoMasterText } from "@/lib/server/utility-service";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  try {
    const patientId = requirePositiveIntParam(request.nextUrl.searchParams, "patient-id");
    const content = await getRyouyouKeikakushoMasterText(patientId);
    return NextResponse.json(content);
  } catch (error) {
    if (error instanceof BadRequestError) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }
    if (error instanceof UtilityOperationError) {
      return NextResponse.json({ error: error.message }, { status: 503 });
    }
    console.error("get-ryouyou-keikakusho-master-text failed", error);
    return NextResponse.json({ error: "Failed to get ryouyou keikakusho master text" }, { status: 500 });
  }
}
