import { NextResponse, type NextRequest } from "next/server";
import { ZodError } from "zod";

import { kouhiSchema } from "@/lib/models/kouhi";
import { withTransaction } from "@/lib/server/database";
import { flushBroadcasts } from "@/lib/server/event-broadcaster";
import { enterKouhi } from "@/lib/server/hoken-service";

export const dynamic = "force-dynamic";

export async function POST(request: NextRequest) {
  try {
    const payload = kouhiSchema.parse(await request.json());
    const { value, broadcasts } = await withTransaction((conn) => enterKouhi(payload, conn));
    flushBroadcasts(broadcasts);
    return NextResponse.json(value);
  } catch (error) {
    if (error instanceof ZodError) {
      return NextResponse.json({ error: "Invalid kouhi payload" }, { status: 400 });
    }
    console.error("enter-kouhi failed", error);
    return NextResponse.json({ error: "Failed to enter kouhi" }, { status: 500 });
  }
}
