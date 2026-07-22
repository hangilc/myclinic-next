import { NextResponse, type NextRequest } from "next/server";

import {
  BadRequestError,
  requireQueryParam
} from "@/lib/server/params";
import { listFillAppointTimeSlots } from "@/lib/server/clinic-operation-service";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  try {
    const params = request.nextUrl.searchParams;
    const from = requireQueryParam(params, "from");
    const upto = requireQueryParam(params, "upto");
    const slots = await listFillAppointTimeSlots(from, upto);
    return NextResponse.json(slots);
  } catch (error) {
    if (error instanceof BadRequestError) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }
    console.error("list-fill-appoint-time-slots failed", error);
    return NextResponse.json(
      { error: "Failed to list appoint time slots" },
      { status: 500 }
    );
  }
}
