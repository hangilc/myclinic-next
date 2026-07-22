import { NextResponse, type NextRequest } from "next/server";

import { BadRequestError, requireQueryParam } from "@/lib/server/params";
import { MiscOperationError, listPatientByBirthday } from "@/lib/server/misc-service";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  try {
    const birthday = requireQueryParam(request.nextUrl.searchParams, "birthday");
    return NextResponse.json(await listPatientByBirthday(birthday));
  } catch (error) {
    if (error instanceof BadRequestError) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }
    if (error instanceof MiscOperationError) {
      return NextResponse.json({ error: error.message }, { status: 503 });
    }
    console.error("list-patient-by-birthday failed", error);
    return NextResponse.json({ error: "Failed to list patients" }, { status: 500 });
  }
}
