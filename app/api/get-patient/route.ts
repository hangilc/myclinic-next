import { NextResponse, type NextRequest } from "next/server";
import type { RowDataPacket } from "mysql2/promise";

import { getMysqlPool } from "@/lib/server/database";
import { patientSchema } from "@/lib/models/patient";

interface PatientRow extends RowDataPacket {
  patientId: number;
  lastName: string;
  firstName: string;
  lastNameYomi: string;
  firstNameYomi: string;
  sex: string;
  birthday: string;
  address: string;
  phone: string;
  memo: string | null;
}

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  const searchParams = request.nextUrl.searchParams;
  const patientIdParam = searchParams.get("patient-id");

  if (!patientIdParam) {
    return NextResponse.json(
      { error: "patient-id query parameter is required" },
      { status: 400 }
    );
  }

  const patientId = Number(patientIdParam);
  if (!Number.isInteger(patientId) || patientId <= 0) {
    return NextResponse.json(
      { error: "patient-id must be a positive integer" },
      { status: 400 }
    );
  }

  try {
    const pool = getMysqlPool();
    const [rows] = await pool.query<PatientRow[]>(
      `
        SELECT
          patient_id AS patientId,
          last_name AS lastName,
          first_name AS firstName,
          last_name_yomi AS lastNameYomi,
          first_name_yomi AS firstNameYomi,
          sex,
          birth_day AS birthday,
          address,
          phone,
          memo
        FROM patient
        WHERE patient_id = ?
      `,
      [patientId]
    );

    if (rows.length === 0) {
      return NextResponse.json(
        { error: `Patient ${patientId} not found` },
        { status: 404 }
      );
    }

    const patient = patientSchema.parse({
      ...rows[0],
      memo: rows[0].memo ?? undefined
    });

    return NextResponse.json(patient);
  } catch (error) {
    console.error("Failed to fetch patient", error);
    return NextResponse.json(
      { error: "Failed to fetch patient" },
      { status: 500 }
    );
  }
}
