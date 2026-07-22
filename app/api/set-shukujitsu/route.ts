import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";

import { setShukujitsu } from "@/lib/server/clinic-operation-service";

const schema = z.record(z.record(z.string()));

export const dynamic = "force-dynamic";

export async function POST(request: NextRequest) {
  try {
    const data = schema.parse(await request.json());
    await setShukujitsu(data);
    return NextResponse.json(true);
  } catch (error) {
    if (error instanceof z.ZodError) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }
    console.error("set-shukujitsu failed", error);
    return NextResponse.json(
      { error: "Failed to write shukujitsu" },
      { status: 500 }
    );
  }
}
