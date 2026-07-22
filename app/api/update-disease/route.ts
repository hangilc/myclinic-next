import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";

import { diseaseSchema } from "@/lib/models/disease";
import { ClinicalOperationError, updateDisease } from "@/lib/server/clinical-service";
import { withTransaction } from "@/lib/server/database";
import { flushBroadcasts } from "@/lib/server/event-broadcaster";
import { NotFoundError } from "@/lib/server/patient-service";

export const dynamic = "force-dynamic";

export async function POST(request: NextRequest) {
  try {
    const disease = diseaseSchema.parse(await request.json());
    const { broadcasts } = await withTransaction((conn) =>
      updateDisease(disease, conn)
    );
    flushBroadcasts(broadcasts);
    return NextResponse.json(true);
  } catch (error) {
    if (error instanceof z.ZodError) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }
    if (error instanceof NotFoundError) {
      return NextResponse.json({ error: error.message }, { status: 404 });
    }
    if (error instanceof ClinicalOperationError) {
      return NextResponse.json({ error: error.message }, { status: 503 });
    }
    console.error("update-disease failed", error);
    return NextResponse.json({ error: "Failed to update disease" }, { status: 500 });
  }
}
