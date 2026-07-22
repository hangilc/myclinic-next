import { NextResponse } from "next/server";

import { listWqueue } from "@/lib/server/visit-service";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const wqueue = await listWqueue();
    return NextResponse.json(wqueue);
  } catch (error) {
    console.error("list-wqueue failed", error);
    return NextResponse.json({ error: "Failed to list wqueue" }, { status: 500 });
  }
}
