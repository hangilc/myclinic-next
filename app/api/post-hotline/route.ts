import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";

import { MiscOperationError, postHotline } from "@/lib/server/misc-service";
import { notifyLegacyServer } from "@/lib/server/notify-legacy-server";

const schema = z.object({
  message: z.string(),
  sender: z.string(),
  recipient: z.string()
});

export const dynamic = "force-dynamic";

export async function POST(request: NextRequest) {
  try {
    const body = schema.parse(await request.json());
    await postHotline(body);
    notifyLegacyServer();
    return NextResponse.json(true);
  } catch (error) {
    if (error instanceof z.ZodError) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }
    if (error instanceof MiscOperationError) {
      return NextResponse.json({ error: error.message }, { status: 503 });
    }
    console.error("post-hotline failed", error);
    return NextResponse.json({ error: "Failed to post hotline" }, { status: 500 });
  }
}
