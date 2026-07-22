import { NextResponse, type NextRequest } from "next/server";

import { listVisitIdByPatientReverse } from "@/lib/server/visit-service";
import {
  BadRequestError,
  requirePositiveIntParam
} from "@/lib/server/params";

function parseOffset(value: string | null): number {
  const parsed = Number(value);
  if (!Number.isInteger(parsed) || parsed < 0) {
    throw new BadRequestError("offset must be a non-negative integer");
  }
  return parsed;
}

function parseCount(value: string | null): number {
  const parsed = Number(value);
  if (!Number.isInteger(parsed) || parsed <= 0) {
    throw new BadRequestError("count must be a positive integer");
  }
  return parsed;
}

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  const params = request.nextUrl.searchParams;
  try {
    const patientId = requirePositiveIntParam(params, "patient-id");
    const offset = parseOffset(params.get("offset"));
    const count = parseCount(params.get("count"));
    const ids = await listVisitIdByPatientReverse(patientId, offset, count);
    return NextResponse.json(ids);
  } catch (error) {
    if (error instanceof BadRequestError) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }
    console.error("list-visit-id-by-patient-reverse failed", error);
    return NextResponse.json(
      { error: "Failed to list visit ids" },
      { status: 500 }
    );
  }
}
