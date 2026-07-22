import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";

import { patientSchema } from "@/lib/models/patient";
import { withTransaction } from "@/lib/server/database";
import { flushBroadcasts } from "@/lib/server/event-broadcaster";
import { NotFoundError, updatePatient } from "@/lib/server/patient-service";

export const dynamic = "force-dynamic";

export async function POST(request: NextRequest) {
  try {
    const patient = patientSchema.parse(await request.json());
    const { broadcasts } = await withTransaction((conn) => updatePatient(patient, conn));
    flushBroadcasts(broadcasts);
    return NextResponse.json(true);
  } catch (error) {
    if (error instanceof z.ZodError) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }
    if (error instanceof NotFoundError) {
      return NextResponse.json({ error: error.message }, { status: 404 });
    }
    console.error("update-patient failed", error);
    return NextResponse.json({ error: "Failed to update patient" }, { status: 500 });
  }
}
