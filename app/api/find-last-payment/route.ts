import { NextResponse, type NextRequest } from "next/server";

import { BadRequestError, requirePositiveIntParam } from "@/lib/server/params";
import { findLastPaymentForVisit } from "@/lib/server/visit-service";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  try {
    const visitId = requirePositiveIntParam(request.nextUrl.searchParams, "visit-id");
    const payment = await findLastPaymentForVisit(visitId);
    return NextResponse.json(payment);
  } catch (error) {
    if (error instanceof BadRequestError) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }
    console.error("find-last-payment failed", error);
    return NextResponse.json({ error: "Failed to find last payment" }, { status: 500 });
  }
}
