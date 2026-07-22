import { NextResponse, type NextRequest } from "next/server";

import { withTransaction } from "@/lib/server/database";
import {
  getCurrentEventId,
  getPatientOrThrow,
  NotFoundError,
  searchPatientsByFuzzyName
} from "@/lib/server/patient-service";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  const text = request.nextUrl.searchParams.get("text");
  if (text === null) {
    return NextResponse.json(
      { error: "text query parameter is required" },
      { status: 400 }
    );
  }

  try {
    const result = await withTransaction(async (conn) => {
      const gen = await getCurrentEventId(conn);
      const trimmed = text.trim();
      if (!trimmed) {
        return { gen, patients: [] };
      }
      if (/^\d+$/.test(trimmed)) {
        const patient = await getPatientOrThrow(Number(trimmed), conn);
        return { gen, patients: [patient] };
      }
      const patients = await searchPatientsByFuzzyName(trimmed, conn);
      return { gen, patients };
    });

    return NextResponse.json([result.gen, result.patients]);
  } catch (error) {
    if (error instanceof NotFoundError) {
      return NextResponse.json(
        { error: error.message },
        { status: 404 }
      );
    }
    console.error("search-patient failed", error);
    return NextResponse.json(
      { error: "Failed to search patient" },
      { status: 500 }
    );
  }
}
