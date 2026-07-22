import type { Pool, PoolConnection, ResultSetHeader, RowDataPacket } from "mysql2/promise";

import { getMysqlPool, queryRows, type Queryable } from "@/lib/server/database";
import { insertAppEvent } from "@/lib/app-event/insert-app-event";
import type { Broadcasting, PendingBroadcast } from "@/lib/server/event-broadcaster";
import type { Shahokokuho } from "@/lib/models/shahokokuho";
import type { Koukikourei } from "@/lib/models/koukikourei";
import type { Roujin } from "@/lib/models/roujin";
import type { Kouhi } from "@/lib/models/kouhi";
import { NotFoundError } from "@/lib/server/patient-service";
import {
  mapKouhi,
  mapKoukikourei,
  mapRoujin,
  mapShahokokuho,
  mapVisit,
  type KouhiRow,
  type KoukikoureiRow,
  type RoujinRow,
  type ShahokokuhoRow,
  type VisitRow
} from "@/lib/server/model-mappers";

interface NumberRow extends RowDataPacket {
  value: number;
}

export class HokenOperationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "HokenOperationError";
  }
}

async function countUsageByColumn(
  table: string,
  column: string,
  id: number,
  db: Queryable = getMysqlPool()
): Promise<number> {
  const rows = await queryRows<NumberRow>(
    db,
    `SELECT COUNT(*) AS value FROM ${table} WHERE ${column} = ?`,
    [id]
  );
  return rows[0]?.value ?? 0;
}

export async function getShahokokuho(
  shahokokuhoId: number,
  db: Queryable = getMysqlPool()
): Promise<Shahokokuho> {
  const rows = await queryRows<ShahokokuhoRow>(
    db,
    `
      SELECT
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
      FROM hoken_shahokokuho
      WHERE shahokokuho_id = ?
      LIMIT 1
    `,
    [shahokokuhoId]
  );
  if (rows.length === 0) {
    throw new NotFoundError(`Shahokokuho ${shahokokuhoId} not found`);
  }
  return mapShahokokuho(rows[0]);
}

export async function getKoukikourei(
  koukikoureiId: number,
  db: Queryable = getMysqlPool()
): Promise<Koukikourei> {
  const rows = await queryRows<KoukikoureiRow>(
    db,
    `
      SELECT
        koukikourei_id AS koukikoureiId,
        patient_id AS patientId,
        hokensha_bangou AS hokenshaBangou,
        hihokensha_bangou AS hihokenshaBangou,
        futan_wari AS futanWari,
        valid_from AS validFrom,
        valid_upto AS validUpto
      FROM hoken_koukikourei
      WHERE koukikourei_id = ?
      LIMIT 1
    `,
    [koukikoureiId]
  );
  if (rows.length === 0) {
    throw new NotFoundError(`Koukikourei ${koukikoureiId} not found`);
  }
  return mapKoukikourei(rows[0]);
}

export async function getKouhi(kouhiId: number, db: Queryable = getMysqlPool()): Promise<Kouhi> {
  const rows = await queryRows<KouhiRow>(
    db,
    `
      SELECT
        kouhi_id AS kouhiId,
        futansha,
        jukyuusha,
        valid_from AS validFrom,
        valid_upto AS validUpto,
        patient_id AS patientId,
        memo
      FROM kouhi
      WHERE kouhi_id = ?
      LIMIT 1
    `,
    [kouhiId]
  );
  if (rows.length === 0) {
    throw new NotFoundError(`Kouhi ${kouhiId} not found`);
  }
  return mapKouhi(rows[0]);
}

export async function enterShahokokuho(
  input: Shahokokuho,
  conn: PoolConnection
): Promise<Broadcasting<Shahokokuho>> {
  const broadcasts: PendingBroadcast[] = [];
  const [result] = await conn.query<ResultSetHeader>(
    `
      INSERT INTO hoken_shahokokuho (
        patient_id, hokensha_bangou, hihokensha_kigou, hihokensha_bangou,
        honnin, valid_from, valid_upto, kourei, edaban
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
    `,
    [
      input.patientId,
      input.hokenshaBangou,
      input.hihokenshaKigou,
      input.hihokenshaBangou,
      input.honninStore,
      input.validFrom,
      input.validUpto,
      input.koureiStore,
      input.edaban
    ]
  );
  const entered = await getShahokokuho(result.insertId, conn);
  const appEventId = await insertAppEvent(conn, "shahokokuho", "created", entered);
  broadcasts.push({ appEventId, model: "shahokokuho", kind: "created", data: entered });
  return { value: entered, broadcasts };
}

export async function enterKoukikourei(
  input: Koukikourei,
  conn: PoolConnection
): Promise<Broadcasting<Koukikourei>> {
  const broadcasts: PendingBroadcast[] = [];
  const [result] = await conn.query<ResultSetHeader>(
    `
      INSERT INTO hoken_koukikourei (
        patient_id, hokensha_bangou, hihokensha_bangou, futan_wari, valid_from, valid_upto, memo
      ) VALUES (?, ?, ?, ?, ?, ?, ?)
    `,
    [
      input.patientId,
      input.hokenshaBangou,
      input.hihokenshaBangou,
      input.futanWari,
      input.validFrom,
      input.validUpto,
      null
    ]
  );
  const entered = await getKoukikourei(result.insertId, conn);
  const appEventId = await insertAppEvent(conn, "koukikourei", "created", entered);
  broadcasts.push({ appEventId, model: "koukikourei", kind: "created", data: entered });
  return { value: entered, broadcasts };
}

export async function enterKouhi(
  input: Kouhi,
  conn: PoolConnection
): Promise<Broadcasting<Kouhi>> {
  const broadcasts: PendingBroadcast[] = [];
  const [result] = await conn.query<ResultSetHeader>(
    `
      INSERT INTO kouhi (
        futansha, jukyuusha, valid_from, valid_upto, patient_id, memo
      ) VALUES (?, ?, ?, ?, ?, ?)
    `,
    [
      input.futansha,
      input.jukyuusha,
      input.validFrom,
      input.validUpto,
      input.patientId,
      input.memo ?? null
    ]
  );
  const entered = await getKouhi(result.insertId, conn);
  const appEventId = await insertAppEvent(conn, "kouhi", "created", entered);
  broadcasts.push({ appEventId, model: "kouhi", kind: "created", data: entered });
  return { value: entered, broadcasts };
}

export async function updateShahokokuho(
  input: Shahokokuho,
  conn: PoolConnection
): Promise<Broadcasting<number>> {
  const broadcasts: PendingBroadcast[] = [];
  const [result] = await conn.query<ResultSetHeader>(
    `
      UPDATE hoken_shahokokuho
      SET
        patient_id = ?,
        hokensha_bangou = ?,
        hihokensha_kigou = ?,
        hihokensha_bangou = ?,
        honnin = ?,
        valid_from = ?,
        valid_upto = ?,
        kourei = ?,
        edaban = ?
      WHERE shahokokuho_id = ?
    `,
    [
      input.patientId,
      input.hokenshaBangou,
      input.hihokenshaKigou,
      input.hihokenshaBangou,
      input.honninStore,
      input.validFrom,
      input.validUpto,
      input.koureiStore,
      input.edaban,
      input.shahokokuhoId
    ]
  );
  if (result.affectedRows === 0) {
    throw new NotFoundError(`Shahokokuho ${input.shahokokuhoId} not found`);
  }
  const appEventId = await insertAppEvent(conn, "shahokokuho", "updated", input);
  broadcasts.push({ appEventId, model: "shahokokuho", kind: "updated", data: input });
  return { value: Number(result.affectedRows), broadcasts };
}

export async function updateKoukikourei(
  input: Koukikourei,
  conn: PoolConnection
): Promise<Broadcasting<void>> {
  const broadcasts: PendingBroadcast[] = [];
  const [result] = await conn.query<ResultSetHeader>(
    `
      UPDATE hoken_koukikourei
      SET
        patient_id = ?,
        hokensha_bangou = ?,
        hihokensha_bangou = ?,
        futan_wari = ?,
        valid_from = ?,
        valid_upto = ?
      WHERE koukikourei_id = ?
    `,
    [
      input.patientId,
      input.hokenshaBangou,
      input.hihokenshaBangou,
      input.futanWari,
      input.validFrom,
      input.validUpto,
      input.koukikoureiId
    ]
  );
  if (result.affectedRows === 0) {
    throw new NotFoundError(`Koukikourei ${input.koukikoureiId} not found`);
  }
  const appEventId = await insertAppEvent(conn, "koukikourei", "updated", input);
  broadcasts.push({ appEventId, model: "koukikourei", kind: "updated", data: input });
  return { value: undefined, broadcasts };
}

export async function updateRoujin(
  input: Roujin,
  conn: PoolConnection
): Promise<void> {
  const [result] = await conn.query<ResultSetHeader>(
    `
      UPDATE hoken_roujin
      SET
        patient_id = ?,
        shichouson = ?,
        jukyuusha = ?,
        futan_wari = ?,
        valid_from = ?,
        valid_upto = ?
      WHERE roujin_id = ?
    `,
    [
      input.patientId,
      input.shichouson,
      input.jukyuusha,
      input.futanWari,
      input.validFrom,
      input.validUpto,
      input.roujinId
    ]
  );
  if (result.affectedRows === 0) {
    throw new NotFoundError(`Roujin ${input.roujinId} not found`);
  }
}

export async function updateKouhi(
  input: Kouhi,
  conn: PoolConnection
): Promise<Broadcasting<void>> {
  const broadcasts: PendingBroadcast[] = [];
  const [result] = await conn.query<ResultSetHeader>(
    `
      UPDATE kouhi
      SET
        patient_id = ?,
        futansha = ?,
        jukyuusha = ?,
        valid_from = ?,
        valid_upto = ?,
        memo = ?
      WHERE kouhi_id = ?
    `,
    [
      input.patientId,
      input.futansha,
      input.jukyuusha,
      input.validFrom,
      input.validUpto,
      input.memo ?? null,
      input.kouhiId
    ]
  );
  if (result.affectedRows === 0) {
    throw new NotFoundError(`Kouhi ${input.kouhiId} not found`);
  }
  const appEventId = await insertAppEvent(conn, "kouhi", "updated", input);
  broadcasts.push({ appEventId, model: "kouhi", kind: "updated", data: input });
  return { value: undefined, broadcasts };
}

export async function deleteShahokokuho(
  shahokokuhoId: number,
  conn: PoolConnection
): Promise<Broadcasting<void>> {
  const broadcasts: PendingBroadcast[] = [];
  const usage = await countUsageByColumn("visit", "shahokokuho_id", shahokokuhoId, conn);
  if (usage > 0) {
    throw new HokenOperationError(
      `cannot delete shahokokuho: ${usage} times used`
    );
  }
  const shaho = await getShahokokuho(shahokokuhoId, conn);
  const [result] = await conn.query<ResultSetHeader>(
    `DELETE FROM hoken_shahokokuho WHERE shahokokuho_id = ?`,
    [shahokokuhoId]
  );
  if (result.affectedRows === 0) {
    throw new NotFoundError(`Shahokokuho ${shahokokuhoId} not found`);
  }
  const appEventId = await insertAppEvent(conn, "shahokokuho", "deleted", shaho);
  broadcasts.push({ appEventId, model: "shahokokuho", kind: "deleted", data: shaho });
  return { value: undefined, broadcasts };
}

export async function deleteKoukikourei(
  koukikoureiId: number,
  conn: PoolConnection
): Promise<Broadcasting<void>> {
  const broadcasts: PendingBroadcast[] = [];
  const usage = await countUsageByColumn("visit", "koukikourei_id", koukikoureiId, conn);
  if (usage > 0) {
    throw new HokenOperationError(
      `cannot delete koukikourei: ${usage} times used`
    );
  }
  const kouki = await getKoukikourei(koukikoureiId, conn);
  const [result] = await conn.query<ResultSetHeader>(
    `DELETE FROM hoken_koukikourei WHERE koukikourei_id = ?`,
    [koukikoureiId]
  );
  if (result.affectedRows === 0) {
    throw new NotFoundError(`Koukikourei ${koukikoureiId} not found`);
  }
  const appEventId = await insertAppEvent(conn, "koukikourei", "deleted", kouki);
  broadcasts.push({ appEventId, model: "koukikourei", kind: "deleted", data: kouki });
  return { value: undefined, broadcasts };
}

export async function deleteKouhi(
  kouhiId: number,
  conn: PoolConnection
): Promise<Broadcasting<void>> {
  const broadcasts: PendingBroadcast[] = [];
  const rows = await queryRows<NumberRow>(
    conn,
    `
      SELECT COUNT(*) AS value
      FROM visit
      WHERE kouhi_1_id = ? OR kouhi_2_id = ? OR kouhi_3_id = ?
    `,
    [kouhiId, kouhiId, kouhiId]
  );
  const usage = rows[0]?.value ?? 0;
  if (usage > 0) {
    throw new HokenOperationError(`cannot delete kouhi: ${usage} times used`);
  }
  const kouhi = await getKouhi(kouhiId, conn);
  const [result] = await conn.query<ResultSetHeader>(
    `DELETE FROM kouhi WHERE kouhi_id = ?`,
    [kouhiId]
  );
  if (result.affectedRows === 0) {
    throw new NotFoundError(`Kouhi ${kouhiId} not found`);
  }
  const appEventId = await insertAppEvent(conn, "kouhi", "deleted", kouhi);
  broadcasts.push({ appEventId, model: "kouhi", kind: "deleted", data: kouhi });
  return { value: undefined, broadcasts };
}

export async function getRoujin(roujinId: number): Promise<Roujin> {
  const rows = await queryRows<RoujinRow>(
    getMysqlPool(),
    `
      SELECT
        roujin_id AS roujinId,
        patient_id AS patientId,
        shichouson,
        jukyuusha,
        futan_wari AS futanWari,
        valid_from AS validFrom,
        valid_upto AS validUpto
      FROM hoken_roujin
      WHERE roujin_id = ?
      LIMIT 1
    `,
    [roujinId]
  );
  if (rows.length === 0) {
    throw new NotFoundError(`Roujin ${roujinId} not found`);
  }
  return mapRoujin(rows[0]);
}

export async function shahokokuhoUsage(shahokokuhoId: number) {
  const rows = await queryRows<VisitRow>(
    getMysqlPool(),
    `
      SELECT
        visit_id AS visitId,
        patient_id AS patientId,
        v_datetime AS visitedAt,
        shahokokuho_id AS shahokokuhoId,
        roujin_id AS roujinId,
        kouhi_1_id AS kouhi1Id,
        kouhi_2_id AS kouhi2Id,
        kouhi_3_id AS kouhi3Id,
        koukikourei_id AS koukikoureiId,
        attributes AS attributes
      FROM visit
      WHERE shahokokuho_id = ?
      ORDER BY visit_id
    `,
    [shahokokuhoId]
  );
  return rows.map(mapVisit);
}

export async function shahokokuhoUsageSince(shahokokuhoId: number, date: string) {
  const rows = await queryRows<VisitRow>(
    getMysqlPool(),
    `
      SELECT
        visit_id AS visitId,
        patient_id AS patientId,
        v_datetime AS visitedAt,
        shahokokuho_id AS shahokokuhoId,
        roujin_id AS roujinId,
        kouhi_1_id AS kouhi1Id,
        kouhi_2_id AS kouhi2Id,
        kouhi_3_id AS kouhi3Id,
        koukikourei_id AS koukikoureiId,
        attributes AS attributes
      FROM visit
      WHERE shahokokuho_id = ? AND DATE(v_datetime) >= ?
      ORDER BY visit_id
    `,
    [shahokokuhoId, date]
  );
  return rows.map(mapVisit);
}

export async function koukikoureiUsage(koukikoureiId: number) {
  const rows = await queryRows<VisitRow>(
    getMysqlPool(),
    `
      SELECT
        visit_id AS visitId,
        patient_id AS patientId,
        v_datetime AS visitedAt,
        shahokokuho_id AS shahokokuhoId,
        roujin_id AS roujinId,
        kouhi_1_id AS kouhi1Id,
        kouhi_2_id AS kouhi2Id,
        kouhi_3_id AS kouhi3Id,
        koukikourei_id AS koukikoureiId,
        attributes AS attributes
      FROM visit
      WHERE koukikourei_id = ?
      ORDER BY visit_id
    `,
    [koukikoureiId]
  );
  return rows.map(mapVisit);
}

export async function koukikoureiUsageSince(
  koukikoureiId: number,
  date: string
) {
  const rows = await queryRows<VisitRow>(
    getMysqlPool(),
    `
      SELECT
        visit_id AS visitId,
        patient_id AS patientId,
        v_datetime AS visitedAt,
        shahokokuho_id AS shahokokuhoId,
        roujin_id AS roujinId,
        kouhi_1_id AS kouhi1Id,
        kouhi_2_id AS kouhi2Id,
        kouhi_3_id AS kouhi3Id,
        koukikourei_id AS koukikoureiId,
        attributes AS attributes
      FROM visit
      WHERE koukikourei_id = ? AND DATE(v_datetime) >= ?
      ORDER BY visit_id
    `,
    [koukikoureiId, date]
  );
  return rows.map(mapVisit);
}

export async function kouhiUsage(kouhiId: number) {
  const rows = await queryRows<VisitRow>(
    getMysqlPool(),
    `
      SELECT
        visit_id AS visitId,
        patient_id AS patientId,
        v_datetime AS visitedAt,
        shahokokuho_id AS shahokokuhoId,
        roujin_id AS roujinId,
        kouhi_1_id AS kouhi1Id,
        kouhi_2_id AS kouhi2Id,
        kouhi_3_id AS kouhi3Id,
        koukikourei_id AS koukikoureiId,
        attributes AS attributes
      FROM visit
      WHERE kouhi_1_id = ? OR kouhi_2_id = ? OR kouhi_3_id = ?
      ORDER BY visit_id
    `,
    [kouhiId, kouhiId, kouhiId]
  );
  return rows.map(mapVisit);
}

export async function kouhiUsageSince(kouhiId: number, date: string) {
  const rows = await queryRows<VisitRow>(
    getMysqlPool(),
    `
      SELECT
        visit_id AS visitId,
        patient_id AS patientId,
        v_datetime AS visitedAt,
        shahokokuho_id AS shahokokuhoId,
        roujin_id AS roujinId,
        kouhi_1_id AS kouhi1Id,
        kouhi_2_id AS kouhi2Id,
        kouhi_3_id AS kouhi3Id,
        koukikourei_id AS koukikoureiId,
        attributes AS attributes
      FROM visit
      WHERE (kouhi_1_id = ? OR kouhi_2_id = ? OR kouhi_3_id = ?)
        AND DATE(v_datetime) >= ?
      ORDER BY visit_id
    `,
    [kouhiId, kouhiId, kouhiId, date]
  );
  return rows.map(mapVisit);
}

export async function countShahokokuhoUsage(shahokokuhoId: number): Promise<number> {
  return countUsageByColumn("visit", "shahokokuho_id", shahokokuhoId);
}

export async function countKoukikoureiUsage(koukikoureiId: number): Promise<number> {
  return countUsageByColumn("visit", "koukikourei_id", koukikoureiId);
}

export async function countKouhiUsage(kouhiId: number): Promise<number> {
  const rows = await queryRows<NumberRow>(
    getMysqlPool(),
    `
      SELECT COUNT(*) AS value
      FROM visit
      WHERE kouhi_1_id = ? OR kouhi_2_id = ? OR kouhi_3_id = ?
    `,
    [kouhiId, kouhiId, kouhiId]
  );
  return rows[0]?.value ?? 0;
}

export async function countShahokokuhoUsageBefore(
  shahokokuhoId: number,
  date: string
): Promise<number> {
  const rows = await queryRows<NumberRow>(
    getMysqlPool(),
    `
      SELECT COUNT(*) AS value
      FROM visit
      WHERE shahokokuho_id = ? AND DATE(v_datetime) < DATE(?)
    `,
    [shahokokuhoId, date]
  );
  return rows[0]?.value ?? 0;
}

export async function countShahokokuhoUsageAfter(
  shahokokuhoId: number,
  date: string
): Promise<number> {
  const rows = await queryRows<NumberRow>(
    getMysqlPool(),
    `
      SELECT COUNT(*) AS value
      FROM visit
      WHERE shahokokuho_id = ? AND DATE(v_datetime) > DATE(?)
    `,
    [shahokokuhoId, date]
  );
  return rows[0]?.value ?? 0;
}

export async function countKoukikoureiUsageBefore(
  koukikoureiId: number,
  date: string
): Promise<number> {
  const rows = await queryRows<NumberRow>(
    getMysqlPool(),
    `
      SELECT COUNT(*) AS value
      FROM visit
      WHERE koukikourei_id = ? AND DATE(v_datetime) < DATE(?)
    `,
    [koukikoureiId, date]
  );
  return rows[0]?.value ?? 0;
}

export async function countKoukikoureiUsageAfter(
  koukikoureiId: number,
  date: string
): Promise<number> {
  const rows = await queryRows<NumberRow>(
    getMysqlPool(),
    `
      SELECT COUNT(*) AS value
      FROM visit
      WHERE koukikourei_id = ? AND DATE(v_datetime) > DATE(?)
    `,
    [koukikoureiId, date]
  );
  return rows[0]?.value ?? 0;
}

export async function countKouhiUsageBefore(
  kouhiId: number,
  date: string
): Promise<number> {
  const rows = await queryRows<NumberRow>(
    getMysqlPool(),
    `
      SELECT COUNT(*) AS value
      FROM visit
      WHERE (kouhi_1_id = ? OR kouhi_2_id = ? OR kouhi_3_id = ?)
        AND DATE(v_datetime) < DATE(?)
    `,
    [kouhiId, kouhiId, kouhiId, date]
  );
  return rows[0]?.value ?? 0;
}

export async function countKouhiUsageAfter(
  kouhiId: number,
  date: string
): Promise<number> {
  const rows = await queryRows<NumberRow>(
    getMysqlPool(),
    `
      SELECT COUNT(*) AS value
      FROM visit
      WHERE (kouhi_1_id = ? OR kouhi_2_id = ? OR kouhi_3_id = ?)
        AND DATE(v_datetime) > DATE(?)
    `,
    [kouhiId, kouhiId, kouhiId, date]
  );
  return rows[0]?.value ?? 0;
}
