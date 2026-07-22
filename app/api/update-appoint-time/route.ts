import { NextResponse, type NextRequest } from "next/server";
import { ZodError } from "zod";

import { appointTimeSchema } from "@/lib/models/appoint-time";
import {
  AppointOperationError,
  updateAppointTime
} from "@/lib/server/appoint-service";
import { withTransaction } from "@/lib/server/database";
import { flushBroadcasts } from "@/lib/server/event-broadcaster";
import { notifyLegacyServer } from "@/lib/server/notify-legacy-server";
import { NotFoundError } from "@/lib/server/patient-service";

export const dynamic = "force-dynamic";

export async function POST(request: NextRequest) {
  try {
    const appointTime = appointTimeSchema.parse(await request.json());
    const { broadcasts } = await withTransaction((conn) =>
      updateAppointTime(appointTime, conn)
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
    if (error instanceof NotFoundError) {
      return NextResponse.json({ error: error.message }, { status: 404 });
    }
    console.error("update-appoint-time failed", error);
    return NextResponse.json({ error: "Failed to update appoint time" }, { status: 500 });
  }
}
