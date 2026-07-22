import { NextResponse, type NextRequest } from "next/server";

import { searchAppointByPatientName } from "@/lib/server/appoint-service";
import { BadRequestError, requireQueryParam } from "@/lib/server/params";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  try {
    const text = requireQueryParam(request.nextUrl.searchParams, "text");
    const result = await searchAppointByPatientName(text);
    return NextResponse.json(result.map((x) => [x.appoint, x.appointTime]));
  } catch (error) {
    if (error instanceof BadRequestError) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }
    console.error("search-appoint-by-patient-name failed", error);
    return NextResponse.json({ error: "Failed to search appoint" }, { status: 500 });
  }
}
