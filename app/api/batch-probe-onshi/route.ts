import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";

import { UtilityOperationError, batchProbeOnshi } from "@/lib/server/utility-service";

const visitIdsSchema = z.array(z.number().int().positive());

export const dynamic = "force-dynamic";

export async function POST(request: NextRequest) {
  try {
    const visitIds = visitIdsSchema.parse(await request.json());
    const found = await batchProbeOnshi(visitIds);
    return NextResponse.json(found);
  } catch (error) {
    if (error instanceof z.ZodError) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }
    if (error instanceof UtilityOperationError) {
      return NextResponse.json({ error: error.message }, { status: 503 });
    }
    console.error("batch-probe-onshi failed", error);
    return NextResponse.json({ error: "Failed to probe onshi" }, { status: 500 });
  }
}
