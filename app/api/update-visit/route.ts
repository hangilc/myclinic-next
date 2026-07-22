import { NextResponse, type NextRequest } from "next/server";
import { ZodError } from "zod";

import { visitSchema } from "@/lib/models/visit";
import { NotFoundError } from "@/lib/server/patient-service";
import { updateVisit } from "@/lib/server/visit-service";
import { withTransaction } from "@/lib/server/database";
import { flushBroadcasts } from "@/lib/server/event-broadcaster";

export const dynamic = "force-dynamic";

export async function POST(request: NextRequest) {
  try {
    const payload = await request.json();
    const visit = visitSchema.parse(payload);
    const { broadcasts } = await withTransaction((conn) =>
      updateVisit(visit, conn)
    );
    flushBroadcasts(broadcasts);
    return NextResponse.json(true);
  } catch (error) {
    if (error instanceof ZodError) {
      return NextResponse.json({ error: "Invalid visit payload" }, { status: 400 });
    }
    if (error instanceof NotFoundError) {
      return NextResponse.json({ error: error.message }, { status: 404 });
    }
    console.error("update-visit failed", error);
    return NextResponse.json({ error: "Failed to update visit" }, { status: 500 });
  }
}
