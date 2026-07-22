import { NextResponse } from "next/server";

import { FileOperationError, listDiseaseExample } from "@/lib/server/file-service";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    return NextResponse.json(await listDiseaseExample());
  } catch (error) {
    if (error instanceof FileOperationError) {
      return NextResponse.json({ error: error.message }, { status: 503 });
    }
    console.error("list-disease-example failed", error);
    return NextResponse.json({ error: "Failed to list disease examples" }, { status: 500 });
  }
}
