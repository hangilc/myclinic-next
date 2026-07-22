import type {
  Pool,
  PoolConnection,
  ResultSetHeader,
  RowDataPacket
} from "mysql2/promise";

import { getMysqlPool, queryRows, type Queryable } from "@/lib/server/database";
import { insertAppEvent } from "@/lib/app-event/insert-app-event";
import type { Broadcasting, PendingBroadcast } from "@/lib/server/event-broadcaster";
import type { Patient } from "@/lib/models/patient";
import type { Shahokokuho } from "@/lib/models/shahokokuho";
import type { Koukikourei } from "@/lib/models/koukikourei";
import type { Roujin } from "@/lib/models/roujin";
import type { Kouhi } from "@/lib/models/kouhi";
import type { Visit } from "@/lib/models/visit";
import { hokenInfoSchema, type HokenInfo } from "@/lib/models/hoken-info";
import {
  mapKouhi,
  mapKoukikourei,
  mapPatient,
  mapRoujin,
  mapShahokokuho,
  type KouhiRow,
  type KoukikoureiRow,
  type PatientRow,
  type RoujinRow,
  type ShahokokuhoRow
} from "./model-mappers";

export class NotFoundError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "NotFoundError";
  }
}

export class PatientOperationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "PatientOperationError";
  }
}

const PATIENT_FIELDS = `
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
`;

const SHAHOKOKUHO_FIELDS = `
  shahokokuho_id AS shahokokuhoId,
  patient_id AS patientId,
  hokensha_bangou AS hokenshaBangou,
  hihokensha_kigou AS hihokenshaKigou,
  hihokensha_bangou AS hihokenshaBangou,
  honnin AS honninStore,
  valid_from AS validFrom,
  valid_upto AS validUpto,
  kourei AS koureiStore,
  edaban
`;

const KOUKIKOUREI_FIELDS = `
  koukikourei_id AS koukikoureiId,
  patient_id AS patientId,
  hokensha_bangou AS hokenshaBangou,
  hihokensha_bangou AS hihokenshaBangou,
  futan_wari AS futanWari,
  valid_from AS validFrom,
  valid_upto AS validUpto
`;

const ROUJIN_FIELDS = `
  roujin_id AS roujinId,
  patient_id AS patientId,
  shichouson,
  jukyuusha,
  futan_wari AS futanWari,
  valid_from AS validFrom,
  valid_upto AS validUpto
`;

const KOUHI_FIELDS = `
  kouhi_id AS kouhiId,
  futansha,
  jukyuusha,
  valid_from AS validFrom,
  valid_upto AS validUpto,
  patient_id AS patientId,
  memo
`;


function resolveDb(db?: Queryable): Queryable {
  return db ?? getMysqlPool();
}

function serializePatientMemo(memo: Patient["memo"]): string | null {
  return memo ? JSON.stringify(memo) : null;
}

export async function getCurrentEventId(conn: PoolConnection): Promise<number> {
  const rows = await queryRows<RowDataPacket & { appEventId: number }>(
    conn,
    `
      SELECT app_event_id AS appEventId
      FROM app_event
      ORDER BY app_event_id DESC
      LIMIT 1
    `,
    []
  );
  if (rows.length === 0) {
    return 0;
  }
  return rows[0].appEventId;
}

export async function findPatientById(
  patientId: number,
  db?: Queryable
): Promise<Patient | null> {
  const rows = await queryRows<PatientRow>(
    resolveDb(db),
    `
      SELECT ${PATIENT_FIELDS}
      FROM patient
      WHERE patient_id = ?
    `,
    [patientId]
  );
  if (rows.length === 0) {
    return null;
  }
  return mapPatient(rows[0]);
}

export async function getPatientOrThrow(
  patientId: number,
  db?: Queryable
): Promise<Patient> {
  const patient = await findPatientById(patientId, db);
  if (!patient) {
    throw new NotFoundError(`Patient ${patientId} not found`);
  }
  return patient;
}

export async function searchPatientsByFuzzyName(
  text: string,
  db?: Queryable
): Promise<Patient[]> {
  const target = text.trim();
  if (!target) {
    return [];
  }
  const parts = target.split(/[ 　]+/, 2);
  const sql =
    parts.length === 1
      ? `
        SELECT ${PATIENT_FIELDS}
        FROM patient
        WHERE
          last_name LIKE ? OR first_name LIKE ? OR
          last_name_yomi LIKE ? OR first_name_yomi LIKE ?
        ORDER BY last_name_yomi, first_name_yomi
      `
      : `
        SELECT ${PATIENT_FIELDS}
        FROM patient
        WHERE
          (last_name LIKE ? OR last_name_yomi LIKE ?) AND
          (first_name LIKE ? OR first_name_yomi LIKE ?)
        ORDER BY last_name_yomi, first_name_yomi
      `;
  const args =
    parts.length === 1
      ? Array(4).fill(`%${parts[0]}%`)
      : [
          `%${parts[0]}%`,
          `%${parts[0]}%`,
          `%${parts[1]}%`,
          `%${parts[1]}%`
        ];
  const rows = await queryRows<PatientRow>(resolveDb(db), sql, args);
  return rows.map(mapPatient);
}

function atDateCondition(): string {
  return `
    valid_from <= DATE(?) AND (valid_upto = '0000-00-00' OR DATE(?) <= valid_upto)
  `;
}

export async function listAvailableShahokokuho(
  patientId: number,
  at: string,
  db?: Queryable
): Promise<Shahokokuho[]> {
  const rows = await queryRows<ShahokokuhoRow>(
    resolveDb(db),
    `
      SELECT ${SHAHOKOKUHO_FIELDS}
      FROM hoken_shahokokuho
      WHERE patient_id = ? AND ${atDateCondition()}
      ORDER BY shahokokuho_id DESC
    `,
    [patientId, at, at]
  );
  return rows.map(mapShahokokuho);
}

export async function listAvailableKoukikourei(
  patientId: number,
  at: string,
  db?: Queryable
): Promise<Koukikourei[]> {
  const rows = await queryRows<KoukikoureiRow>(
    resolveDb(db),
    `
      SELECT ${KOUKIKOUREI_FIELDS}
      FROM hoken_koukikourei
      WHERE patient_id = ? AND ${atDateCondition()}
      ORDER BY koukikourei_id DESC
    `,
    [patientId, at, at]
  );
  return rows.map(mapKoukikourei);
}

export async function listAvailableRoujin(
  patientId: number,
  at: string,
  db?: Queryable
): Promise<Roujin[]> {
  const rows = await queryRows<RoujinRow>(
    resolveDb(db),
    `
      SELECT ${ROUJIN_FIELDS}
      FROM hoken_roujin
      WHERE patient_id = ? AND ${atDateCondition()}
      ORDER BY roujin_id DESC
    `,
    [patientId, at, at]
  );
  return rows.map(mapRoujin);
}

export async function listAvailableKouhi(
  patientId: number,
  at: string,
  db?: Queryable
): Promise<Kouhi[]> {
  const rows = await queryRows<KouhiRow>(
    resolveDb(db),
    `
      SELECT ${KOUHI_FIELDS}
      FROM kouhi
      WHERE patient_id = ? AND ${atDateCondition()}
      ORDER BY kouhi_id DESC
    `,
    [patientId, at, at]
  );
  return rows.map(mapKouhi);
}

export async function listAllShahokokuho(
  patientId: number,
  db?: Queryable
): Promise<Shahokokuho[]> {
  const rows = await queryRows<ShahokokuhoRow>(
    resolveDb(db),
    `
      SELECT ${SHAHOKOKUHO_FIELDS}
      FROM hoken_shahokokuho
      WHERE patient_id = ?
      ORDER BY shahokokuho_id DESC
    `,
    [patientId]
  );
  return rows.map(mapShahokokuho);
}

export async function listAllKoukikourei(
  patientId: number,
  db?: Queryable
): Promise<Koukikourei[]> {
  const rows = await queryRows<KoukikoureiRow>(
    resolveDb(db),
    `
      SELECT ${KOUKIKOUREI_FIELDS}
      FROM hoken_koukikourei
      WHERE patient_id = ?
      ORDER BY koukikourei_id DESC
    `,
    [patientId]
  );
  return rows.map(mapKoukikourei);
}

export async function listAllRoujin(
  patientId: number,
  db?: Queryable
): Promise<Roujin[]> {
  const rows = await queryRows<RoujinRow>(
    resolveDb(db),
    `
      SELECT ${ROUJIN_FIELDS}
      FROM hoken_roujin
      WHERE patient_id = ?
      ORDER BY roujin_id DESC
    `,
    [patientId]
  );
  return rows.map(mapRoujin);
}

export async function listAllKouhi(
  patientId: number,
  db?: Queryable
): Promise<Kouhi[]> {
  const rows = await queryRows<KouhiRow>(
    resolveDb(db),
    `
      SELECT ${KOUHI_FIELDS}
      FROM kouhi
      WHERE patient_id = ?
      ORDER BY kouhi_id DESC
    `,
    [patientId]
  );
  return rows.map(mapKouhi);
}

export async function listAllHoken(
  patientId: number,
  db?: Queryable
): Promise<{
  shahokokuhoList: Shahokokuho[];
  koukikoureiList: Koukikourei[];
  roujinList: Roujin[];
  kouhiList: Kouhi[];
}> {
  const database = resolveDb(db);
  const [shahokokuhoList, koukikoureiList, roujinList, kouhiList] =
    await Promise.all([
      listAllShahokokuho(patientId, database),
      listAllKoukikourei(patientId, database),
      listAllRoujin(patientId, database),
      listAllKouhi(patientId, database)
    ]);
  return { shahokokuhoList, koukikoureiList, roujinList, kouhiList };
}

export async function searchPatientsByPhone(
  text: string,
  db?: Queryable
): Promise<Patient[]> {
  const pattern = `%${text}%`;
  const rows = await queryRows<PatientRow>(
    resolveDb(db),
    `
      SELECT ${PATIENT_FIELDS}
      FROM patient
      WHERE phone LIKE ?
      ORDER BY last_name_yomi, first_name_yomi
    `,
    [pattern]
  );
  return rows.map(mapPatient);
}

export async function batchGetPatients(
  patientIds: number[],
  db?: Queryable
): Promise<Record<number, Patient>> {
  if (patientIds.length === 0) {
    return {};
  }
  const uniqueIds = Array.from(new Set(patientIds));
  const rows = await queryRows<PatientRow>(
    resolveDb(db),
    `
      SELECT ${PATIENT_FIELDS}
      FROM patient
      WHERE patient_id IN (?)
    `,
    [uniqueIds]
  );
  const map = new Map<number, Patient>();
  rows.forEach((row) => {
    const patient = mapPatient(row);
    map.set(patient.patientId, patient);
  });
  if (map.size !== uniqueIds.length) {
    throw new NotFoundError("One or more patients are missing");
  }
  return Object.fromEntries(map);
}

async function findShahokokuhoById(
  shahokokuhoId: number,
  db?: Queryable
): Promise<Shahokokuho | null> {
  const rows = await queryRows<ShahokokuhoRow>(
    resolveDb(db),
    `
      SELECT ${SHAHOKOKUHO_FIELDS}
      FROM hoken_shahokokuho
      WHERE shahokokuho_id = ?
    `,
    [shahokokuhoId]
  );
  return rows.length > 0 ? mapShahokokuho(rows[0]) : null;
}

async function findKoukikoureiById(
  koukikoureiId: number,
  db?: Queryable
): Promise<Koukikourei | null> {
  const rows = await queryRows<KoukikoureiRow>(
    resolveDb(db),
    `
      SELECT ${KOUKIKOUREI_FIELDS}
      FROM hoken_koukikourei
      WHERE koukikourei_id = ?
    `,
    [koukikoureiId]
  );
  return rows.length > 0 ? mapKoukikourei(rows[0]) : null;
}

async function findRoujinById(
  roujinId: number,
  db?: Queryable
): Promise<Roujin | null> {
  const rows = await queryRows<RoujinRow>(
    resolveDb(db),
    `
      SELECT ${ROUJIN_FIELDS}
      FROM hoken_roujin
      WHERE roujin_id = ?
    `,
    [roujinId]
  );
  return rows.length > 0 ? mapRoujin(rows[0]) : null;
}

async function findKouhiById(
  kouhiId: number,
  db?: Queryable
): Promise<Kouhi | null> {
  const rows = await queryRows<KouhiRow>(
    resolveDb(db),
    `
      SELECT ${KOUHI_FIELDS}
      FROM kouhi
      WHERE kouhi_id = ?
    `,
    [kouhiId]
  );
  return rows.length > 0 ? mapKouhi(rows[0]) : null;
}

export async function getHokenInfoForVisit(
  visit: Visit,
  db?: Queryable
): Promise<HokenInfo> {
  const database = resolveDb(db);
  const info: HokenInfo = { kouhiList: [] };

  const kouhiIds = [visit.kouhi1Id, visit.kouhi2Id, visit.kouhi3Id].filter(
    (id) => id > 0
  );

  const [shahokokuho, roujin, koukikourei, ...kouhiResults] = await Promise.all([
    visit.shahokokuhoId > 0 ? findShahokokuhoById(visit.shahokokuhoId, database) : null,
    visit.roujinId > 0 ? findRoujinById(visit.roujinId, database) : null,
    visit.koukikoureiId > 0 ? findKoukikoureiById(visit.koukikoureiId, database) : null,
    ...kouhiIds.map((id) => findKouhiById(id, database)),
  ]);

  if (shahokokuho) info.shahokokuho = shahokokuho;
  if (roujin) info.roujin = roujin;
  if (koukikourei) info.koukikourei = koukikourei;
  info.kouhiList = kouhiResults.filter((r) => r != null);

  return hokenInfoSchema.parse(info);
}

interface NumberRow extends RowDataPacket {
  value: number;
}

export async function enterPatient(
  patient: Patient,
  conn: PoolConnection
): Promise<Broadcasting<Patient>> {
  const [result] = await conn.query<ResultSetHeader>(
    `
      INSERT INTO patient (
        last_name,
        first_name,
        last_name_yomi,
        first_name_yomi,
        sex,
        birth_day,
        address,
        phone,
        memo
      )
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
    `,
    [
      patient.lastName,
      patient.firstName,
      patient.lastNameYomi,
      patient.firstNameYomi,
      patient.sex,
      patient.birthday,
      patient.address,
      patient.phone,
      serializePatientMemo(patient.memo)
    ]
  );
  const entered = await findPatientById(Number(result.insertId), conn);
  if (!entered) {
    throw new NotFoundError("Created patient was not found");
  }
  const appEventId = await insertAppEvent(conn, "patient", "created", entered);
  return {
    value: entered,
    broadcasts: [{ appEventId, model: "patient", kind: "created", data: entered }]
  };
}

export async function updatePatient(
  patient: Patient,
  conn: PoolConnection
): Promise<Broadcasting<void>> {
  const [result] = await conn.query<ResultSetHeader>(
    `
      UPDATE patient
      SET
        last_name = ?,
        first_name = ?,
        last_name_yomi = ?,
        first_name_yomi = ?,
        sex = ?,
        birth_day = ?,
        address = ?,
        phone = ?,
        memo = ?
      WHERE patient_id = ?
    `,
    [
      patient.lastName,
      patient.firstName,
      patient.lastNameYomi,
      patient.firstNameYomi,
      patient.sex,
      patient.birthday,
      patient.address,
      patient.phone,
      serializePatientMemo(patient.memo),
      patient.patientId
    ]
  );
  if (result.affectedRows === 0) {
    throw new NotFoundError(`Patient ${patient.patientId} not found`);
  }
  const updated = await findPatientById(patient.patientId, conn);
  const broadcasts: PendingBroadcast[] = [];
  if (updated) {
    const appEventId = await insertAppEvent(conn, "patient", "updated", updated);
    broadcasts.push({ appEventId, model: "patient", kind: "updated", data: updated });
  }
  return { value: undefined, broadcasts };
}

export async function safelyDeletePatient(
  patientId: number,
  conn: PoolConnection
): Promise<Broadcasting<void>> {
  const patient = await getPatientOrThrow(patientId, conn);

  const appointRows = await queryRows<NumberRow>(
    conn,
    `SELECT COUNT(*) AS value FROM appoint WHERE patient_id = ?`,
    [patientId]
  );
  if (appointRows[0].value > 0) {
    throw new PatientOperationError("has appoints");
  }

  const diseaseRows = await queryRows<NumberRow>(
    conn,
    `SELECT COUNT(*) AS value FROM disease WHERE patient_id = ?`,
    [patientId]
  );
  if (diseaseRows[0].value > 0) {
    throw new PatientOperationError("has diseases");
  }

  const hokenInfo = await listAllHoken(patientId, conn);
  if (hokenInfo.shahokokuhoList.length > 0) {
    throw new PatientOperationError("has shahokokuho");
  }
  if (hokenInfo.koukikoureiList.length > 0) {
    throw new PatientOperationError("has koukikourei");
  }
  if (hokenInfo.roujinList.length > 0) {
    throw new PatientOperationError("has roujin");
  }
  if (hokenInfo.kouhiList.length > 0) {
    throw new PatientOperationError("has kouhi");
  }

  const visitRows = await queryRows<NumberRow>(
    conn,
    `SELECT COUNT(*) AS value FROM visit WHERE patient_id = ?`,
    [patientId]
  );
  if (visitRows[0].value > 0) {
    throw new PatientOperationError("has visits");
  }

  const [result] = await conn.query<ResultSetHeader>(
    `DELETE FROM patient WHERE patient_id = ?`,
    [patientId]
  );
  if (result.affectedRows === 0) {
    throw new NotFoundError(`Patient ${patientId} not found`);
  }
  const appEventId = await insertAppEvent(conn, "patient", "deleted", patient);
  return {
    value: undefined,
    broadcasts: [{ appEventId, model: "patient", kind: "deleted", data: patient }]
  };
}

export async function searchDupPatient(
  db?: Queryable
): Promise<Array<{ patient1: Patient; patient2: Patient }>> {
  const pairs = await queryRows<
    RowDataPacket & { patient1Id: number; patient2Id: number }
  >(
    resolveDb(db),
    `
      SELECT
        p1.patient_id AS patient1Id,
        p2.patient_id AS patient2Id
      FROM patient AS p1, patient AS p2
      WHERE
        p1.patient_id < p2.patient_id AND
        p1.last_name = p2.last_name AND
        p1.first_name = p2.first_name AND
        p1.birth_day = p2.birth_day
      ORDER BY p1.patient_id
    `,
    []
  );

  const result: Array<{ patient1: Patient; patient2: Patient }> = [];
  for (const pair of pairs) {
    const patient1 = await getPatientOrThrow(pair.patient1Id, db);
    const patient2 = await getPatientOrThrow(pair.patient2Id, db);
    result.push({ patient1, patient2 });
  }
  return result;
}
