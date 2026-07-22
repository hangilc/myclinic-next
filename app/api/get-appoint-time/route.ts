import { NextResponse, type NextRequest } from "next/server";

import { getAppointTime } from "@/lib/server/appoint-service";
import { NotFoundError } from "@/lib/server/patient-service";
import { BadRequestError, requirePositiveIntParam } from "@/lib/server/params";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  try {
    const appointTimeId = requirePositiveIntParam(
      request.nextUrl.searchParams,
      "appoint-time-id"
    );
    return NextResponse.json(await getAppointTime(appointTimeId));
  } catch (error) {
    if (error instanceof BadRequestError) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }
    if (error instanceof NotFoundError) {
      return NextResponse.json({ error: error.message }, { status: 404 });
    }
    console.error("get-appoint-time failed", error);
    return NextResponse.json({ error: "Failed to get appoint time" }, { status: 500 });
  }
}
