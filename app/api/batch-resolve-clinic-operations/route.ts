import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";

import { batchResolveClinicOperations } from "@/lib/server/clinic-operation-service";

const schema = z.array(z.string());

export const dynamic = "force-dynamic";

export async function POST(request: NextRequest) {
  try {
    const dates = schema.parse(await request.json());
    const result = await batchResolveClinicOperations(dates);
    return NextResponse.json(result);
  } catch (error) {
    if (error instanceof z.ZodError) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }
    console.error("batch-resolve-clinic-operations failed", error);
    return NextResponse.json(
      { error: "Failed to resolve clinic operations" },
      { status: 500 }
    );
  }
}
