import { NextResponse } from "next/server";

import { getNextAppEventId } from "@/lib/server/visit-service";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const id = await getNextAppEventId();
    return NextResponse.json(id);
  } catch (error) {
    console.error("get-next-app-event-id failed", error);
    return NextResponse.json(
      { error: "Failed to get next app event id" },
      { status: 500 }
    );
  }
}
