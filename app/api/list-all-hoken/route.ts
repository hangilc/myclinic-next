import { NextResponse, type NextRequest } from "next/server";

import { listAllHoken, NotFoundError } from "@/lib/server/patient-service";
import {
  BadRequestError,
  requirePositiveIntParam
} from "@/lib/server/params";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  const params = request.nextUrl.searchParams;

  try {
    const patientId = requirePositiveIntParam(params, "patient-id");
    const result = await listAllHoken(patientId);
    return NextResponse.json([
      result.shahokokuhoList,
      result.koukikoureiList,
      result.roujinList,
      result.kouhiList
    ]);
  } catch (error) {
    if (error instanceof BadRequestError) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }
    if (error instanceof NotFoundError) {
      return NextResponse.json({ error: error.message }, { status: 404 });
    }
    console.error("list-all-hoken failed", error);
    return NextResponse.json(
      { error: "Failed to load patient hoken" },
      { status: 500 }
    );
  }
}
