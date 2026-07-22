import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";

import { onshiSchema } from "@/lib/models/onshi";
import { withTransaction } from "@/lib/server/database";
import { flushBroadcasts } from "@/lib/server/event-broadcaster";
import { UtilityOperationError, setOnshi } from "@/lib/server/utility-service";

export const dynamic = "force-dynamic";

export async function POST(request: NextRequest) {
  try {
    const payload = onshiSchema.parse(await request.json());
    const { broadcasts } = await withTransaction((conn) =>
      setOnshi(payload, conn)
    );
    flushBroadcasts(broadcasts);
    return NextResponse.json(true);
  } catch (error) {
    if (error instanceof z.ZodError) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }
    if (error instanceof UtilityOperationError) {
      return NextResponse.json({ error: error.message }, { status: 503 });
    }
    console.error("set-onshi failed", error);
    return NextResponse.json({ error: "Failed to set onshi" }, { status: 500 });
  }
}
