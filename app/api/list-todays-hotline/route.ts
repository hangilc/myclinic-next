import { NextResponse } from "next/server";

import { MiscOperationError, listTodaysHotline } from "@/lib/server/misc-service";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    return NextResponse.json(await listTodaysHotline());
  } catch (error) {
    if (error instanceof MiscOperationError) {
      return NextResponse.json({ error: error.message }, { status: 503 });
    }
    console.error("list-todays-hotline failed", error);
    return NextResponse.json({ error: "Failed to list hotline" }, { status: 500 });
  }
}
