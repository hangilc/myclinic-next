import { NextResponse } from "next/server";

import { listWqueueFullPayload } from "@/lib/server/visit-service";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const payload = await listWqueueFullPayload();
    return NextResponse.json(payload);
  } catch (error) {
    const message =
      error instanceof Error
        ? `${error.name}: ${error.message}`
        : `Non-Error thrown: ${String(error)}`;
    console.error("list-wqueue-full failed:", message);
    if (error instanceof Error && error.stack) {
      console.error(error.stack);
    }
    return NextResponse.json(
      { error: "Failed to load wqueue" },
      { status: 500 }
    );
  }
}
