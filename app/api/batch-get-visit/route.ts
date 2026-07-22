import { NextResponse, type NextRequest } from "next/server";

import { NotFoundError } from "@/lib/server/patient-service";
import { batchGetVisit } from "@/lib/server/visit-service";

export const dynamic = "force-dynamic";

export async function POST(request: NextRequest) {
  try {
    const payload = await request.json();
    if (!Array.isArray(payload) || !payload.every((v) => Number.isInteger(v) && v > 0)) {
      return NextResponse.json({ error: "Body must be an array of positive integers" }, { status: 400 });
    }
    const result = await batchGetVisit(payload);
    return NextResponse.json(result);
  } catch (error) {
    if (error instanceof NotFoundError) {
      return NextResponse.json({ error: error.message }, { status: 404 });
    }
    console.error("batch-get-visit failed", error);
    return NextResponse.json({ error: "Failed to batch get visit" }, { status: 500 });
  }
}
