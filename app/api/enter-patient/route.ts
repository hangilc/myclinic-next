import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";

import { patientSchema } from "@/lib/models/patient";
import { withTransaction } from "@/lib/server/database";
import { flushBroadcasts } from "@/lib/server/event-broadcaster";
import { enterPatient } from "@/lib/server/patient-service";

export const dynamic = "force-dynamic";

export async function POST(request: NextRequest) {
  try {
    const patient = patientSchema.parse(await request.json());
    const { value: entered, broadcasts } = await withTransaction((conn) =>
      enterPatient(patient, conn)
    );
    flushBroadcasts(broadcasts);
    return NextResponse.json(entered);
  } catch (error) {
    if (error instanceof z.ZodError) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }
    console.error("enter-patient failed", error);
    return NextResponse.json({ error: "Failed to enter patient" }, { status: 500 });
  }
}
