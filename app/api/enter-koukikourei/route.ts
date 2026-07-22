import { NextResponse, type NextRequest } from "next/server";
import { ZodError } from "zod";

import { koukikoureiSchema } from "@/lib/models/koukikourei";
import { withTransaction } from "@/lib/server/database";
import { flushBroadcasts } from "@/lib/server/event-broadcaster";
import { enterKoukikourei } from "@/lib/server/hoken-service";

export const dynamic = "force-dynamic";

export async function POST(request: NextRequest) {
  try {
    const payload = koukikoureiSchema.parse(await request.json());
    const { value, broadcasts } = await withTransaction((conn) => enterKoukikourei(payload, conn));
    flushBroadcasts(broadcasts);
    return NextResponse.json(value);
  } catch (error) {
    if (error instanceof ZodError) {
      return NextResponse.json({ error: "Invalid koukikourei payload" }, { status: 400 });
    }
    console.error("enter-koukikourei failed", error);
    return NextResponse.json({ error: "Failed to enter koukikourei" }, { status: 500 });
  }
}
