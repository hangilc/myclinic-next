import { NextResponse, type NextRequest } from "next/server";
import { ZodError } from "zod";

import { appointSchema } from "@/lib/models/appoint";
import {
  AppointOperationError,
  registerAppoint
} from "@/lib/server/appoint-service";
import { withTransaction } from "@/lib/server/database";
import { flushBroadcasts } from "@/lib/server/event-broadcaster";
import { notifyLegacyServer } from "@/lib/server/notify-legacy-server";

export const dynamic = "force-dynamic";

export async function POST(request: NextRequest) {
  try {
    const appoint = appointSchema.parse(await request.json());
    const { value, broadcasts } = await withTransaction((conn) =>
      registerAppoint(appoint, conn)
    );
    flushBroadcasts(broadcasts);
    notifyLegacyServer();
    return NextResponse.json(value);
  } catch (error) {
    if (error instanceof ZodError) {
      return NextResponse.json({ error: "Invalid appoint payload" }, { status: 400 });
    }
    if (error instanceof AppointOperationError) {
      return NextResponse.json({ error: error.message }, { status: 503 });
    }
    console.error("register-appoint failed", error);
    return NextResponse.json({ error: "Failed to register appoint" }, { status: 500 });
  }
}
