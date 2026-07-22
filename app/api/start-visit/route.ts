import { NextResponse, type NextRequest } from "next/server";

import { NotFoundError } from "@/lib/server/patient-service";
import {
  BadRequestError,
  requirePositiveIntParam,
  requireQueryParam
} from "@/lib/server/params";
import { startVisitWithPatient } from "@/lib/server/visit-service";
import { withTransaction } from "@/lib/server/database";
import { flushBroadcasts } from "@/lib/server/event-broadcaster";
import { notifyLegacyServer } from "@/lib/server/notify-legacy-server";

export const dynamic = "force-dynamic";

// POST (not GET): this creates a new visit row (auto-increment id), so it is
// non-idempotent — a transparent browser retry on a churned keep-alive socket
// would silently create a duplicate visit. Its sibling start-visit-with-hoken
// is already a POST for the same reason.
export async function POST(request: NextRequest) {
  try {
    const params = request.nextUrl.searchParams;
    const patientId = requirePositiveIntParam(params, "patient-id");
    const at = requireQueryParam(params, "at");
    const { value, broadcasts } = await withTransaction((conn) =>
      startVisitWithPatient(patientId, at, conn)
    );
    flushBroadcasts(broadcasts);
    notifyLegacyServer();
    return NextResponse.json(value);
  } catch (error) {
    if (error instanceof BadRequestError) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }
    if (error instanceof NotFoundError) {
      return NextResponse.json({ error: error.message }, { status: 404 });
    }
    console.error("start-visit failed", error);
    return NextResponse.json({ error: "Failed to start visit" }, { status: 500 });
  }
}
