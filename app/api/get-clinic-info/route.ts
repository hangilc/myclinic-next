import { NextResponse } from "next/server";

import { UtilityOperationError, getClinicInfo } from "@/lib/server/utility-service";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const clinicInfo = await getClinicInfo();
    return NextResponse.json(clinicInfo);
  } catch (error) {
    if (error instanceof UtilityOperationError) {
      return NextResponse.json({ error: error.message }, { status: 503 });
    }
    console.error("get-clinic-info failed", error);
    return NextResponse.json({ error: "Failed to load clinic info" }, { status: 500 });
  }
}
