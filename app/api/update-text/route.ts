import { NextResponse, type NextRequest } from "next/server";
import { ZodError } from "zod";

import { textSchema } from "@/lib/models/text";
import { NotFoundError } from "@/lib/server/patient-service";
import { updateText } from "@/lib/server/visit-service";
import { withTransaction } from "@/lib/server/database";
import { flushBroadcasts } from "@/lib/server/event-broadcaster";

export const dynamic = "force-dynamic";

export async function POST(request: NextRequest) {
  try {
    const payload = await request.json();
    const text = textSchema.parse(payload);
    const { broadcasts } = await withTransaction((conn) =>
      updateText(text, conn)
    );
    flushBroadcasts(broadcasts);
    return NextResponse.json(true);
  } catch (error) {
    if (error instanceof ZodError) {
      return NextResponse.json({ error: "Invalid text payload" }, { status: 400 });
    }
    if (error instanceof NotFoundError) {
      return NextResponse.json({ error: error.message }, { status: 404 });
    }
    console.error("update-text failed", error);
    return NextResponse.json({ error: "Failed to update text" }, { status: 500 });
  }
}
