import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";

import { conductShinryouSchema } from "@/lib/models/conduct-shinryou";
import { ClinicalOperationError, updateConductShinryou } from "@/lib/server/clinical-service";
import { withTransaction } from "@/lib/server/database";
import { flushBroadcasts } from "@/lib/server/event-broadcaster";
import { NotFoundError } from "@/lib/server/patient-service";

export const dynamic = "force-dynamic";

export async function POST(request: NextRequest) {
  try {
    const body = conductShinryouSchema.parse(await request.json());
    const { value, broadcasts } = await withTransaction((conn) =>
      updateConductShinryou(body, conn)
    );
    flushBroadcasts(broadcasts);
    return NextResponse.json(value);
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
    console.error("update-conduct-shinryou failed", error);
    return NextResponse.json({ error: "Failed to update conduct shinryou" }, { status: 500 });
  }
}
