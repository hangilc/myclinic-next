import { NextResponse, type NextRequest } from "next/server";
import { ZodError } from "zod";

import { appointSchema } from "@/lib/models/appoint";
import { updateAppoint } from "@/lib/server/appoint-service";
import { withTransaction } from "@/lib/server/database";
import { flushBroadcasts } from "@/lib/server/event-broadcaster";
import { notifyLegacyServer } from "@/lib/server/notify-legacy-server";
import { NotFoundError } from "@/lib/server/patient-service";

export const dynamic = "force-dynamic";

export async function POST(request: NextRequest) {
  try {
    const appoint = appointSchema.parse(await request.json());
    const { broadcasts } = await withTransaction((conn) =>
      updateAppoint(appoint, conn)
    );
    flushBroadcasts(broadcasts);
    notifyLegacyServer();
    return NextResponse.json(true);
  } catch (error) {
    if (error instanceof ZodError) {
      return NextResponse.json({ error: "Invalid appoint payload" }, { status: 400 });
    }
    if (error instanceof NotFoundError) {
      return NextResponse.json({ error: error.message }, { status: 404 });
    }
    console.error("update-appoint failed", error);
    return NextResponse.json({ error: "Failed to update appoint" }, { status: 500 });
  }
}
