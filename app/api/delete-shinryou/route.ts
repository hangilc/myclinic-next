import { NextResponse, type NextRequest } from "next/server";

import { BadRequestError, requirePositiveIntParam } from "@/lib/server/params";
import { ClinicalOperationError, deleteShinryou } from "@/lib/server/clinical-service";
import { withTransaction } from "@/lib/server/database";
import { flushBroadcasts } from "@/lib/server/event-broadcaster";
import { NotFoundError } from "@/lib/server/patient-service";

export const dynamic = "force-dynamic";

// POST (not GET): mutation endpoint; a GET write invites browser prefetch/retry.
export async function POST(request: NextRequest) {
  try {
    const shinryouId = requirePositiveIntParam(request.nextUrl.searchParams, "shinryou-id");
    const { broadcasts } = await withTransaction((conn) =>
      deleteShinryou(shinryouId, conn)
    );
    flushBroadcasts(broadcasts);
    return NextResponse.json(true);
  } catch (error) {
    if (error instanceof BadRequestError) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }
    if (error instanceof NotFoundError) {
      return NextResponse.json({ error: error.message }, { status: 404 });
    }
    if (error instanceof ClinicalOperationError) {
      return NextResponse.json({ error: error.message }, { status: 503 });
    }
    console.error("delete-shinryou failed", error);
    return NextResponse.json({ error: "Failed to delete shinryou" }, { status: 500 });
  }
}
