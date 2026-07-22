import { NextResponse, type NextRequest } from "next/server";

import { listAppointTimeFilled } from "@/lib/server/visit-service";
import {
  BadRequestError,
  requireQueryParam
} from "@/lib/server/params";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  const params = request.nextUrl.searchParams;
  try {
    const date = requireQueryParam(params, "date");
    const { gen, entries } = await listAppointTimeFilled(date);
    const payload = entries.map(({ appointTime, appoints }) => [
      appointTime,
      appoints
    ]);
    return NextResponse.json([gen, payload]);
  } catch (error) {
    if (error instanceof BadRequestError) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }
    console.error("list-appoint-time-filled failed", error);
    return NextResponse.json(
      { error: "Failed to load appointments" },
      { status: 500 }
    );
  }
}
