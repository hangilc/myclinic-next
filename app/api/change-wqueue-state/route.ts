import { NextResponse, type NextRequest } from "next/server";

import {
  BadRequestError,
  requireNonNegativeIntParam,
  requirePositiveIntParam
} from "@/lib/server/params";
import { NotFoundError } from "@/lib/server/patient-service";
import { findWqueue, updateWqueue } from "@/lib/server/visit-service";
import { withTransaction } from "@/lib/server/database";
import { flushBroadcasts } from "@/lib/server/event-broadcaster";
import { notifyLegacyServer } from "@/lib/server/notify-legacy-server";

export const dynamic = "force-dynamic";

// POST (not GET): this mutates wqueue state. A GET write invites Chrome's
// idempotent-connection-reuse retry on a churned keep-alive socket, which was
// observed to double-deliver this request. updateWqueue is itself idempotent
// (it sets a fixed target state), so a duplicate is harmless either way, but
// POST opts out of the transparent-retry path. Mirrors enter-charge-value.
export async function POST(request: NextRequest) {
  try {
    const params = request.nextUrl.searchParams;
    const visitId = requirePositiveIntParam(params, "visit-id");
    const waitState = requireNonNegativeIntParam(params, "wqueue-state");
    const { broadcasts } = await withTransaction((conn) =>
      updateWqueue({ visitId, waitState }, conn)
    );
    flushBroadcasts(broadcasts);
    notifyLegacyServer();
    const changed = await findWqueue(visitId);
    if (!changed) {
      throw new NotFoundError(`Wqueue ${visitId} not found`);
    }
    return NextResponse.json(changed);
  } catch (error) {
    if (error instanceof BadRequestError) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }
    if (error instanceof NotFoundError) {
      return NextResponse.json({ error: error.message }, { status: 404 });
    }
    console.error("change-wqueue-state failed", error);
    return NextResponse.json(
      { error: "Failed to change wqueue state" },
      { status: 500 }
    );
  }
}
