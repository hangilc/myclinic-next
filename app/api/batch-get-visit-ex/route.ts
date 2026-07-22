import { NextResponse, type NextRequest } from "next/server";

import { batchGetVisitEx } from "@/lib/server/visit-service";
import { NotFoundError } from "@/lib/server/patient-service";

export const dynamic = "force-dynamic";

function parseVisitIds(payload: unknown): number[] {
  if (!Array.isArray(payload)) {
    throw new Error("Body must be an array of visit ids");
  }
  const visitIds = payload.map((value) => Number(value));
  if (!visitIds.every((id) => Number.isInteger(id) && id > 0)) {
    throw new Error("All visit ids must be positive integers");
  }
  return visitIds;
}

export async function POST(request: NextRequest) {
  try {
    const payload = await request.json();
    const visitIds = parseVisitIds(payload);
    const visits = await batchGetVisitEx(visitIds);
    return NextResponse.json(visits);
  } catch (error) {
    if (error instanceof NotFoundError) {
      return NextResponse.json({ error: error.message }, { status: 404 });
    }
    if (error instanceof Error && error.message.includes("visit ids")) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }
    const message =
      error instanceof Error
        ? `${error.name}: ${error.message}`
        : `Non-Error thrown: ${String(error)}`;
    console.error("batch-get-visit-ex failed:", message);
    if (error instanceof Error && error.stack) {
      console.error(error.stack);
    }
    return NextResponse.json(
      { error: "Failed to load visits" },
      { status: 500 }
    );
  }
}
