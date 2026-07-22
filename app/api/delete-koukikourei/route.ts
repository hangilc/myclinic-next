import { NextResponse, type NextRequest } from "next/server";

import { withTransaction } from "@/lib/server/database";
import { flushBroadcasts } from "@/lib/server/event-broadcaster";
import { HokenOperationError, deleteKoukikourei } from "@/lib/server/hoken-service";
import { NotFoundError } from "@/lib/server/patient-service";
import { BadRequestError, requirePositiveIntParam } from "@/lib/server/params";

export const dynamic = "force-dynamic";

// POST (not GET): mutation endpoint; a GET write invites browser prefetch/retry.
export async function POST(request: NextRequest) {
  try {
    const id = requirePositiveIntParam(request.nextUrl.searchParams, "koukikourei-id");
    const { broadcasts } = await withTransaction((conn) => deleteKoukikourei(id, conn));
    flushBroadcasts(broadcasts);
    return NextResponse.json(true);
  } catch (error) {
    if (error instanceof BadRequestError) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }
    if (error instanceof HokenOperationError) {
      return NextResponse.json({ error: error.message }, { status: 503 });
    }
    if (error instanceof NotFoundError) {
      return NextResponse.json({ error: error.message }, { status: 404 });
    }
    console.error("delete-koukikourei failed", error);
    return NextResponse.json({ error: "Failed to delete koukikourei" }, { status: 500 });
  }
}
