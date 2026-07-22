import { NextResponse, type NextRequest } from "next/server";

import { searchAppointByPatientName2 } from "@/lib/server/appoint-service";
import { BadRequestError, requireQueryParam } from "@/lib/server/params";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  try {
    const params = request.nextUrl.searchParams;
    const text1 = requireQueryParam(params, "text1");
    const text2 = requireQueryParam(params, "text2");
    const result = await searchAppointByPatientName2(text1, text2);
    return NextResponse.json(result.map((x) => [x.appoint, x.appointTime]));
  } catch (error) {
    if (error instanceof BadRequestError) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }
    console.error("search-appoint-by-patient-name2 failed", error);
    return NextResponse.json({ error: "Failed to search appoint" }, { status: 500 });
  }
}
