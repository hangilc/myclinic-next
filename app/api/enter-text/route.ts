import { NextResponse, type NextRequest } from "next/server";
import { ZodError } from "zod";

import { textSchema } from "@/lib/models/text";
import { insertVisitText } from "@/lib/server/visit-service";
import { withTransaction } from "@/lib/server/database";
import { flushBroadcasts } from "@/lib/server/event-broadcaster";

const textInputSchema = textSchema.extend({
  textId: textSchema.shape.textId.optional()
});

export const dynamic = "force-dynamic";

export async function POST(request: NextRequest) {
  try {
    const payload = await request.json();
    const data = textInputSchema.parse(payload);
    const { value, broadcasts } = await withTransaction((conn) =>
      insertVisitText(
        {
          visitId: data.visitId,
          content: data.content,
          memo: data.memo ?? null
        },
        conn
      )
    );
    flushBroadcasts(broadcasts);
    return NextResponse.json(value);
  } catch (error) {
    if (error instanceof ZodError) {
      return NextResponse.json({ error: "Invalid text payload" }, { status: 400 });
    }
    console.error("enter-text failed", error);
    return NextResponse.json(
      { error: "Failed to enter text" },
      { status: 500 }
    );
  }
}
