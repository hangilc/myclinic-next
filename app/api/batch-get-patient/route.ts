import { NextResponse, type NextRequest } from "next/server";

import { batchGetPatients, NotFoundError } from "@/lib/server/patient-service";

export const dynamic = "force-dynamic";

export async function POST(request: NextRequest) {
  try {
    const payload = (await request.json()) as unknown;
    if (!Array.isArray(payload)) {
      return NextResponse.json(
        { error: "Request body must be an array of patient ids" },
        { status: 400 }
      );
    }
    const patientIds = payload.map((value) => Number(value));
    if (!patientIds.every((id) => Number.isInteger(id) && id > 0)) {
      return NextResponse.json(
        { error: "All patient ids must be positive integers" },
        { status: 400 }
      );
    }

    const result = await batchGetPatients(patientIds);
    return NextResponse.json(result);
  } catch (error) {
    if (error instanceof NotFoundError) {
      return NextResponse.json(
        { error: error.message },
        { status: 404 }
      );
    }
    console.error("batch-get-patient failed", error);
    return NextResponse.json(
      { error: "Failed to batch load patients" },
      { status: 500 }
    );
  }
}
