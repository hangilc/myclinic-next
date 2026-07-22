import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";

import { MiscOperationError, batchGetChargePayment } from "@/lib/server/misc-service";

const schema = z.array(z.number().int().positive());

export const dynamic = "force-dynamic";

export async function POST(request: NextRequest) {
  try {
    const visitIds = schema.parse(await request.json());
    return NextResponse.json(await batchGetChargePayment(visitIds));
  } catch (error) {
    if (error instanceof z.ZodError) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }
    if (error instanceof MiscOperationError) {
      return NextResponse.json({ error: error.message }, { status: 503 });
    }
    console.error("batch-get-charge-payment failed", error);
    return NextResponse.json({ error: "Failed to get charge/payment batch" }, { status: 500 });
  }
}
