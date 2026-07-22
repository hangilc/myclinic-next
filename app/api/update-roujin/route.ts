import { NextResponse, type NextRequest } from "next/server";
import { ZodError } from "zod";

import { roujinSchema } from "@/lib/models/roujin";
import { withTransaction } from "@/lib/server/database";
import { NotFoundError } from "@/lib/server/patient-service";
import { updateRoujin } from "@/lib/server/hoken-service";

export const dynamic = "force-dynamic";

export async function POST(request: NextRequest) {
  try {
    const payload = roujinSchema.parse(await request.json());
    await withTransaction((conn) => updateRoujin(payload, conn));
    return NextResponse.json(true);
  } catch (error) {
    if (error instanceof ZodError) {
      return NextResponse.json({ error: "Invalid roujin payload" }, { status: 400 });
    }
    if (error instanceof NotFoundError) {
      return NextResponse.json({ error: error.message }, { status: 404 });
    }
    console.error("update-roujin failed", error);
    return NextResponse.json({ error: "Failed to update roujin" }, { status: 500 });
  }
}
