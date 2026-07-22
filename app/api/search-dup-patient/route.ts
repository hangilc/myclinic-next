import { NextResponse } from "next/server";

import { searchDupPatient } from "@/lib/server/patient-service";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const result = await searchDupPatient();
    return NextResponse.json(result);
  } catch (error) {
    console.error("search-dup-patient failed", error);
    return NextResponse.json({ error: "Failed to search duplicate patients" }, { status: 500 });
  }
}
