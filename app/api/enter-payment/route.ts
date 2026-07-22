import { NextResponse, type NextRequest } from "next/server";
import { ZodError } from "zod";

import { paymentSchema } from "@/lib/models/payment";
import { enterPayment } from "@/lib/server/visit-service";
import { withTransaction } from "@/lib/server/database";
import { flushBroadcasts } from "@/lib/server/event-broadcaster";

export const dynamic = "force-dynamic";

export async function POST(request: NextRequest) {
  try {
    const payload = await request.json();
    const payment = paymentSchema.parse(payload);
    const { broadcasts } = await withTransaction((conn) =>
      enterPayment(payment, conn)
    );
    flushBroadcasts(broadcasts);
    return NextResponse.json(true);
  } catch (error) {
    if (error instanceof ZodError) {
      return NextResponse.json({ error: "Invalid payment payload" }, { status: 400 });
    }
    console.error("enter-payment failed", error);
    return NextResponse.json({ error: "Failed to enter payment" }, { status: 500 });
  }
}
