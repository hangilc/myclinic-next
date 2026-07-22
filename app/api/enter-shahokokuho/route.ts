import { NextResponse, type NextRequest } from "next/server";
import { ZodError } from "zod";

import { shahokokuhoSchema } from "@/lib/models/shahokokuho";
import { withTransaction } from "@/lib/server/database";
import { flushBroadcasts } from "@/lib/server/event-broadcaster";
import { enterShahokokuho } from "@/lib/server/hoken-service";

export const dynamic = "force-dynamic";

export async function POST(request: NextRequest) {
  try {
    const payload = shahokokuhoSchema.parse(await request.json());
    const { value, broadcasts } = await withTransaction((conn) => enterShahokokuho(payload, conn));
    flushBroadcasts(broadcasts);
    return NextResponse.json(value);
  } catch (error) {
    if (error instanceof ZodError) {
      return NextResponse.json({ error: "Invalid shahokokuho payload" }, { status: 400 });
    }
    console.error("enter-shahokokuho failed", error);
    return NextResponse.json({ error: "Failed to enter shahokokuho" }, { status: 500 });
  }
}
