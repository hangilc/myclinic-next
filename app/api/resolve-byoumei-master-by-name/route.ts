import { NextResponse, type NextRequest } from "next/server";

import { BadRequestError, requireQueryParam } from "@/lib/server/params";
import { ClinicalOperationError, resolveByoumeiMasterByName } from "@/lib/server/clinical-service";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  try {
    const params = request.nextUrl.searchParams;
    const name = requireQueryParam(params, "name");
    const at = requireQueryParam(params, "at");
    const result = await resolveByoumeiMasterByName(name, at);
    return NextResponse.json(result);
  } catch (error) {
    if (error instanceof BadRequestError) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }
    if (error instanceof ClinicalOperationError) {
      return NextResponse.json({ error: error.message }, { status: 503 });
    }
    console.error("resolve-byoumei-master-by-name failed", error);
    return NextResponse.json({ error: "Failed to resolve byoumei" }, { status: 500 });
  }
}
