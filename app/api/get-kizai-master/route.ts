import { NextResponse, type NextRequest } from "next/server";

import { NotFoundError } from "@/lib/server/patient-service";
import {
  BadRequestError,
  requirePositiveIntParam,
  requireQueryParam
} from "@/lib/server/params";
import { getKizaiMaster } from "@/lib/server/master-service";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  try {
    const params = request.nextUrl.searchParams;
    const kizaicode = requirePositiveIntParam(params, "kizaicode");
    const at = requireQueryParam(params, "at");
    const result = await getKizaiMaster(kizaicode, at);
    return NextResponse.json(result);
  } catch (error) {
    if (error instanceof BadRequestError) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }
    if (error instanceof NotFoundError) {
      return NextResponse.json({ error: error.message }, { status: 404 });
    }
    console.error("get-kizai-master failed", error);
    return NextResponse.json(
      { error: "Failed to get kizai master" },
      { status: 500 }
    );
  }
}
