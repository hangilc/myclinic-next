import { NextResponse, type NextRequest } from "next/server";

import { NotFoundError } from "@/lib/server/patient-service";
import { BadRequestError, requirePositiveIntParam } from "@/lib/server/params";
import { getKouhi } from "@/lib/server/hoken-service";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  try {
    const id = requirePositiveIntParam(request.nextUrl.searchParams, "kouhi-id");
    const result = await getKouhi(id);
    return NextResponse.json(result);
  } catch (error) {
    if (error instanceof BadRequestError) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }
    if (error instanceof NotFoundError) {
      return NextResponse.json({ error: error.message }, { status: 404 });
    }
    console.error("get-kouhi failed", error);
    return NextResponse.json({ error: "Failed to get kouhi" }, { status: 500 });
  }
}
