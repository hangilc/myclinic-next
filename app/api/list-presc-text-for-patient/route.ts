import { NextResponse, type NextRequest } from "next/server";
import { getMysqlPool } from "@/lib/server/database";
import { BadRequestError, requirePositiveIntParam } from "@/lib/server/params";
import type { RowDataPacket } from "mysql2";

export const dynamic = "force-dynamic";

interface TextVisitRow extends RowDataPacket {
  textId: number;
  visitId: number;
  content: string;
  memo: string | null;
  visitedAt: string;
}

export async function GET(request: NextRequest) {
  try {
    const params = request.nextUrl.searchParams;
    const patientId = requirePositiveIntParam(params, "patient-id");
    const pool = getMysqlPool();
    const [rows] = await pool.query<TextVisitRow[]>(
      `
        SELECT
          t.text_id AS textId,
          t.visit_id AS visitId,
          t.content AS content,
          t.memo AS memo,
          v.v_datetime AS visitedAt
        FROM visit_text t
        JOIN visit v ON t.visit_id = v.visit_id
        WHERE v.patient_id = ?
          AND (
            t.content LIKE '%院外処方%'
            OR JSON_UNQUOTE(JSON_EXTRACT(t.memo, '$.kind')) = 'shohou'
          )
        ORDER BY v.v_datetime DESC
      `,
      [patientId],
    );
    const result = rows.map((row) => ({
      text: {
        textId: row.textId,
        visitId: row.visitId,
        content: row.content,
        memo: typeof row.memo === "string" ? row.memo : row.memo ? JSON.stringify(row.memo) : undefined,
      },
      visitedAt: row.visitedAt,
    }));
    return NextResponse.json(result);
  } catch (error) {
    if (error instanceof BadRequestError) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }
    console.error("list-presc-text-for-patient failed", error);
    return NextResponse.json(
      { error: "Failed to list prescription texts" },
      { status: 500 },
    );
  }
}
