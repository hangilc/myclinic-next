import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";

import { koukikoureiSchema } from "@/lib/models/koukikourei";
import { shahokokuhoSchema } from "@/lib/models/shahokokuho";
import { withTransaction } from "@/lib/server/database";
import { flushBroadcasts } from "@/lib/server/event-broadcaster";
import { MiscOperationError, batchEnterOrUpdateHoken } from "@/lib/server/misc-service";

const schema = z.object({
  shahokokuhoList: z.array(shahokokuhoSchema),
  koukikoureiList: z.array(koukikoureiSchema)
});

export const dynamic = "force-dynamic";

export async function POST(request: NextRequest) {
  try {
    const body = schema.parse(await request.json());
    const { value, broadcasts } = await withTransaction((conn) =>
      batchEnterOrUpdateHoken(body, conn)
    );
    flushBroadcasts(broadcasts);
    return NextResponse.json(value);
  } catch (error) {
    if (error instanceof z.ZodError) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }
    if (error instanceof MiscOperationError) {
      return NextResponse.json({ error: error.message }, { status: 503 });
    }
    console.error("batch-enter-or-update-hoken failed", error);
    return NextResponse.json({ error: "Failed to batch enter/update hoken" }, { status: 500 });
  }
}
