import { NextResponse } from "next/server";

import { getShukujitsu } from "@/lib/server/clinic-operation-service";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const data = await getShukujitsu();
    return NextResponse.json(data);
  } catch (error) {
    console.error("get-shukujitsu failed", error);
    return NextResponse.json(
      { error: "Failed to read shukujitsu" },
      { status: 500 }
    );
  }
}
