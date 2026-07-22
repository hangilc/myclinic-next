import { NextResponse, type NextRequest } from "next/server";
import { ZodError } from "zod";

import { appointTimeSchema } from "@/lib/models/appoint-time";
import {
  AppointOperationError,
  addAppointTime
} from "@/lib/server/appoint-service";
import { withTransaction } from "@/lib/server/database";
import { flushBroadcasts } from "@/lib/server/event-broadcaster";
import { notifyLegacyServer } from "@/lib/server/notify-legacy-server";

export const dynamic = "force-dynamic";

export async function POST(request: NextRequest) {
  try {
    const appointTime = appointTimeSchema.parse(await request.json());
    if (!(appointTime.fromTime < appointTime.untilTime)) {
      return NextResponse.json(
        { error: "Invalid appoint time values: from time is after until time" },
        { status: 400 }
      );
    }
    const { broadcasts } = await withTransaction((conn) =>
      addAppointTime(appointTime, conn)
    );
    flushBroadcasts(broadcasts);
    notifyLegacyServer();
    return NextResponse.json(true);
  } catch (error) {
    if (error instanceof ZodError) {
      return NextResponse.json({ error: "Invalid appoint-time payload" }, { status: 400 });
    }
    if (error instanceof AppointOperationError) {
      return NextResponse.json({ error: error.message }, { status: 503 });
    }
    console.error("add-appoint-time failed", error);
    return NextResponse.json({ error: "Failed to add appoint time" }, { status: 500 });
  }
}
