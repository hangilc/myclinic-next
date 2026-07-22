import { NextResponse, type NextRequest } from "next/server";
import { ZodError } from "zod";

import { kouhiSchema } from "@/lib/models/kouhi";
import { withTransaction } from "@/lib/server/database";
import { flushBroadcasts } from "@/lib/server/event-broadcaster";
import { NotFoundError } from "@/lib/server/patient-service";
import { updateKouhi } from "@/lib/server/hoken-service";

export const dynamic = "force-dynamic";

export async function POST(request: NextRequest) {
  try {
    const payload = kouhiSchema.parse(await request.json());
    const { broadcasts } = await withTransaction((conn) => updateKouhi(payload, conn));
    flushBroadcasts(broadcasts);
    return NextResponse.json(true);
  } catch (error) {
    if (error instanceof ZodError) {
      return NextResponse.json({ error: "Invalid kouhi payload" }, { status: 400 });
    }
    if (error instanceof NotFoundError) {
      return NextResponse.json({ error: error.message }, { status: 404 });
    }
    console.error("update-kouhi failed", error);
    return NextResponse.json({ error: "Failed to update kouhi" }, { status: 500 });
  }
}
