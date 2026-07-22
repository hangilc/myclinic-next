import { NextResponse, type NextRequest } from "next/server";
import { ZodError } from "zod";

import { shahokokuhoSchema } from "@/lib/models/shahokokuho";
import { withTransaction } from "@/lib/server/database";
import { flushBroadcasts } from "@/lib/server/event-broadcaster";
import { NotFoundError } from "@/lib/server/patient-service";
import { updateShahokokuho } from "@/lib/server/hoken-service";

export const dynamic = "force-dynamic";

export async function POST(request: NextRequest) {
  try {
    const payload = shahokokuhoSchema.parse(await request.json());
    const { value, broadcasts } = await withTransaction((conn) => updateShahokokuho(payload, conn));
    flushBroadcasts(broadcasts);
    return NextResponse.json(value);
  } catch (error) {
    if (error instanceof ZodError) {
      return NextResponse.json({ error: "Invalid shahokokuho payload" }, { status: 400 });
    }
    if (error instanceof NotFoundError) {
      return NextResponse.json({ error: error.message }, { status: 404 });
    }
    console.error("update-shahokokuho failed", error);
    return NextResponse.json({ error: "Failed to update shahokokuho" }, { status: 500 });
  }
}
