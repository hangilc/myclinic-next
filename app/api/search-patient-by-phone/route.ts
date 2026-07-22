import { NextResponse, type NextRequest } from "next/server";

import { searchPatientsByPhone } from "@/lib/server/patient-service";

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
    const patients = await searchPatientsByPhone(text);
    return NextResponse.json(patients);
  } catch (error) {
    console.error("search-patient-by-phone failed", error);
    return NextResponse.json(
      { error: "Failed to search patient by phone" },
      { status: 500 }
    );
  }
}
