import { NextResponse } from "next/server";

import { listConfigKeys } from "@/lib/server/config-service";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const keys = await listConfigKeys();
    return NextResponse.json(keys);
  } catch (error) {
    console.error("list-config-key failed", error);
    return NextResponse.json(
      { error: "Failed to list config keys" },
      { status: 500 }
    );
  }
}
