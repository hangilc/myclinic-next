import { NextResponse, type NextRequest } from "next/server";
import { ZodError } from "zod";

import { hokenIdSetSchema } from "@/lib/models/hoken-id-set";
import {
  BadRequestError,
  requirePositiveIntParam
} from "@/lib/server/params";
import { updateVisitHokenIds } from "@/lib/server/visit-service";
import { withTransaction } from "@/lib/server/database";
import { flushBroadcasts } from "@/lib/server/event-broadcaster";

export const dynamic = "force-dynamic";

export async function POST(request: NextRequest) {
  const params = request.nextUrl.searchParams;
  try {
    const visitId = requirePositiveIntParam(params, "visit-id");
    const payload = await request.json();
    const hokenIds = hokenIdSetSchema.parse(payload);
    const { broadcasts } = await withTransaction((conn) =>
      updateVisitHokenIds(visitId, hokenIds, conn)
    );
    flushBroadcasts(broadcasts);
    return NextResponse.json(true);
  } catch (error) {
    if (error instanceof BadRequestError || error instanceof ZodError) {
      return NextResponse.json({ error: "Invalid request" }, { status: 400 });
    }
    console.error("update-hoken-ids failed", error);
    return NextResponse.json(
      { error: "Failed to update hoken ids" },
      { status: 500 }
    );
  }
}
