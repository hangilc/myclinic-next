import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";

import { MiscOperationError, batchCountHokenUsage } from "@/lib/server/misc-service";

const schema = z.tuple([
  z.array(z.number().int().nonnegative()),
  z.array(z.number().int().nonnegative()),
  z.array(z.number().int().nonnegative()),
  z.array(z.number().int().nonnegative())
]);

export const dynamic = "force-dynamic";

export async function POST(request: NextRequest) {
  try {
    const [shaho, kouki, roujin, kouhi] = schema.parse(await request.json());
    return NextResponse.json(await batchCountHokenUsage(shaho, kouki, roujin, kouhi));
  } catch (error) {
    if (error instanceof z.ZodError) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }
    if (error instanceof MiscOperationError) {
      return NextResponse.json({ error: error.message }, { status: 503 });
    }
    console.error("batch-count-hoken-usage failed", error);
    return NextResponse.json({ error: "Failed to batch count hoken usage" }, { status: 500 });
  }
}
