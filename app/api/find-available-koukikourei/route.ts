import { NextResponse, type NextRequest } from "next/server";

import {
  listAvailableKoukikourei,
  NotFoundError
} from "@/lib/server/patient-service";
import {
  BadRequestError,
  requirePositiveIntParam,
  requireQueryParam
} from "@/lib/server/params";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  const params = request.nextUrl.searchParams;

  try {
    const patientId = requirePositiveIntParam(params, "patient-id");
    const at = requireQueryParam(params, "at");
    const list = await listAvailableKoukikourei(patientId, at);
    const item = list.length > 0 ? list[list.length - 1] : null;
    return NextResponse.json(item);
  } catch (error) {
    if (error instanceof BadRequestError) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }
    if (error instanceof NotFoundError) {
      return NextResponse.json({ error: error.message }, { status: 404 });
    }
    console.error("find-available-koukikourei failed", error);
    return NextResponse.json(
      { error: "Failed to select koukikourei" },
      { status: 500 }
    );
  }
}
