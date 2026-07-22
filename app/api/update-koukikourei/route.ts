import { NextResponse, type NextRequest } from "next/server";
import { ZodError } from "zod";

import { koukikoureiSchema } from "@/lib/models/koukikourei";
import { withTransaction } from "@/lib/server/database";
import { flushBroadcasts } from "@/lib/server/event-broadcaster";
import { NotFoundError } from "@/lib/server/patient-service";
import { updateKoukikourei } from "@/lib/server/hoken-service";

export const dynamic = "force-dynamic";

export async function POST(request: NextRequest) {
  try {
    const payload = koukikoureiSchema.parse(await request.json());
    const { broadcasts } = await withTransaction((conn) => updateKoukikourei(payload, conn));
    flushBroadcasts(broadcasts);
    return NextResponse.json(true);
  } catch (error) {
    if (error instanceof ZodError) {
      return NextResponse.json({ error: "Invalid koukikourei payload" }, { status: 400 });
    }
    if (error instanceof NotFoundError) {
      return NextResponse.json({ error: error.message }, { status: 404 });
    }
    console.error("update-koukikourei failed", error);
    return NextResponse.json({ error: "Failed to update koukikourei" }, { status: 500 });
  }
}
