import { NextResponse, type NextRequest } from "next/server";
import { ZodError } from "zod";

import { DateWrapper } from "@/lib/date-wrapper";
import { hokenIdSetSchema } from "@/lib/models/hoken-id-set";
import { NotFoundError } from "@/lib/server/patient-service";
import {
  BadRequestError,
  requirePositiveIntParam,
} from "@/lib/server/params";
import { startVisitWithHokenIds } from "@/lib/server/visit-service";
import { withTransaction } from "@/lib/server/database";
import { flushBroadcasts } from "@/lib/server/event-broadcaster";
import { notifyLegacyServer } from "@/lib/server/notify-legacy-server";

export const dynamic = "force-dynamic";

export async function POST(request: NextRequest) {
  try {
    const params = request.nextUrl.searchParams;
    const patientId = requirePositiveIntParam(params, "patient-id");
    const at = params.get("at") ?? DateWrapper.fromDate(new Date()).asSqlDateTime();
    const payload = await request.json();
    const hoken = hokenIdSetSchema.parse(payload);
    const { value, broadcasts } = await withTransaction((conn) =>
      startVisitWithHokenIds(patientId, at, hoken, conn)
    );
    flushBroadcasts(broadcasts);
    notifyLegacyServer();
    return NextResponse.json(value);
  } catch (error) {
    if (error instanceof ZodError || error instanceof BadRequestError) {
      return NextResponse.json({ error: "Invalid request" }, { status: 400 });
    }
    if (error instanceof NotFoundError) {
      return NextResponse.json({ error: error.message }, { status: 404 });
    }
    console.error("start-visit-with-hoken failed", error);
    return NextResponse.json(
      { error: "Failed to start visit with hoken" },
      { status: 500 }
    );
  }
}
