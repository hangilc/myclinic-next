import { NextResponse } from "next/server";

import { UtilityOperationError, getWebphoneToken } from "@/lib/server/utility-service";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    // Disabled on the public demo: this route issues a telephony token and is
    // unauthenticated, so it must not be reachable there.
    if (process.env.IS_DEMO_SITE === "true") {
      return NextResponse.json({ error: "Not found" }, { status: 404 });
    }
    const token = await getWebphoneToken();
    return NextResponse.json(token);
  } catch (error) {
    if (error instanceof UtilityOperationError) {
      return NextResponse.json({ error: error.message }, { status: 503 });
    }
    console.error("get-webphone-token failed", error);
    return NextResponse.json({ error: "Failed to get webphone token" }, { status: 500 });
  }
}
