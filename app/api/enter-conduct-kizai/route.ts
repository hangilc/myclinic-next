import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";

import { conductKizaiSchema } from "@/lib/models/conduct-kizai";
import { ClinicalOperationError, enterConductKizai } from "@/lib/server/clinical-service";
import { withTransaction } from "@/lib/server/database";
import { flushBroadcasts } from "@/lib/server/event-broadcaster";

export const dynamic = "force-dynamic";

export async function POST(request: NextRequest) {
  try {
    const body = conductKizaiSchema.parse(await request.json());
    const { value, broadcasts } = await withTransaction((conn) =>
      enterConductKizai(body, conn)
    );
    flushBroadcasts(broadcasts);
    return NextResponse.json(value);
  } catch (error) {
    if (error instanceof z.ZodError) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }
    if (error instanceof ClinicalOperationError) {
      return NextResponse.json({ error: error.message }, { status: 503 });
    }
    console.error("enter-conduct-kizai failed", error);
    return NextResponse.json({ error: "Failed to enter conduct kizai" }, { status: 500 });
  }
}
