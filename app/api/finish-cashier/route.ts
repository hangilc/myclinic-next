import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";

import { paymentSchema } from "@/lib/models/payment";
import { MiscOperationError, finishCashier } from "@/lib/server/misc-service";
import { notifyLegacyServer } from "@/lib/server/notify-legacy-server";
import { withTransaction } from "@/lib/server/database";
import { flushBroadcasts } from "@/lib/server/event-broadcaster";

export const dynamic = "force-dynamic";

export async function POST(request: NextRequest) {
  try {
    const payment = paymentSchema.parse(await request.json());
    const { broadcasts } = await withTransaction((conn) =>
      finishCashier(payment, conn)
    );
    flushBroadcasts(broadcasts);
    notifyLegacyServer();
    return NextResponse.json(true);
  } catch (error) {
    if (error instanceof z.ZodError) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }
    if (error instanceof MiscOperationError) {
      return NextResponse.json({ error: error.message }, { status: 503 });
    }
    console.error("finish-cashier failed", error);
    return NextResponse.json({ error: "Failed to finish cashier" }, { status: 500 });
  }
}
