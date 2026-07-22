import { NextResponse, type NextRequest } from "next/server";

import { withTransaction } from "@/lib/server/database";
import {
  getCurrentEventId,
  getPatientOrThrow,
  listAvailableKouhi,
  listAvailableKoukikourei,
  listAvailableRoujin,
  listAvailableShahokokuho,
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

    const payload = await withTransaction(async (conn) => {
      const eventId = await getCurrentEventId(conn);
      const patient = await getPatientOrThrow(patientId, conn);
      const [shahokokuhoList, koukikoureiList, roujinList, kouhiList] =
        await Promise.all([
          listAvailableShahokokuho(patientId, at, conn),
          listAvailableKoukikourei(patientId, at, conn),
          listAvailableRoujin(patientId, at, conn),
          listAvailableKouhi(patientId, at, conn)
        ]);
      return [
        eventId,
        patient,
        shahokokuhoList,
        koukikoureiList,
        roujinList,
        kouhiList
      ];
    });

    return NextResponse.json(payload);
  } catch (error) {
    if (error instanceof BadRequestError) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }
    if (error instanceof NotFoundError) {
      return NextResponse.json({ error: error.message }, { status: 404 });
    }
    console.error("get-patient-hoken failed", error);
    return NextResponse.json(
      { error: "Failed to load patient hoken" },
      { status: 500 }
    );
  }
}
