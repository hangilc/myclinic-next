import { NextResponse, type NextRequest } from "next/server";

import { countVisitsByPatient } from "@/lib/server/visit-service";
import {
  BadRequestError,
  requirePositiveIntParam
} from "@/lib/server/params";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  const params = request.nextUrl.searchParams;
  try {
    const patientId = requirePositiveIntParam(params, "patient-id");
    const count = await countVisitsByPatient(patientId);
    return NextResponse.json(count);
  } catch (error) {
    if (error instanceof BadRequestError) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }
    console.error("count-visit-by-patient failed", error);
    return NextResponse.json(
      { error: "Failed to count visits" },
      { status: 500 }
    );
  }
}
