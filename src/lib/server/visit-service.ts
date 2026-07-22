import type {
  Pool,
  PoolConnection,
  ResultSetHeader,
  RowDataPacket
} from "mysql2/promise";

import { getMysqlPool, queryRows, withTransaction, type Queryable } from "@/lib/server/database";
import { insertAppEvent } from "@/lib/app-event/insert-app-event";
import type { PendingBroadcast, Broadcasting } from "@/lib/server/event-broadcaster";
import { appEventSchema, type AppEvent } from "@/lib/models/app-event";
import { visitSchema, type Visit } from "@/lib/models/visit";
import type { Wqueue } from "@/lib/models/wqueue";
import { patientSchema, type Patient } from "@/lib/models/patient";
import type { Text } from "@/lib/models/text";
import { textSchema } from "@/lib/models/text";
import type { VisitEx } from "@/lib/models/visit-ex";
import { visitExSchema } from "@/lib/models/visit-ex";
import type { DrugEx } from "@/lib/models/drug-ex";
import { drugExSchema } from "@/lib/models/drug-ex";
import type { ShinryouEx } from "@/lib/models/shinryou-ex";
import { shinryouExSchema } from "@/lib/models/shinryou-ex";
import type { ConductEx } from "@/lib/models/conduct-ex";
import { conductExSchema } from "@/lib/models/conduct-ex";
import { conductDrugExSchema } from "@/lib/models/conduct-drug-ex";
import { conductShinryouExSchema } from "@/lib/models/conduct-shinryou-ex";
import { conductKizaiExSchema } from "@/lib/models/conduct-kizai-ex";
import { chargeSchema } from "@/lib/models/charge";
import { paymentSchema } from "@/lib/models/payment";
import type { AppointTime } from "@/lib/models/appoint-time";
import { appointTimeSchema } from "@/lib/models/appoint-time";
import type { Appoint } from "@/lib/models/appoint";
import { appointSchema } from "@/lib/models/appoint";
import type { HokenIdSet } from "@/lib/models/hoken-id-set";
import type { ConductKind } from "@/lib/models/conduct-kind";
import {
  CONDUCT_KIND_CODE_GAZOU,
  CONDUCT_KIND_CODE_HIKA_CHUUSHA,
  CONDUCT_KIND_CODE_JOUMYAKU_CHUUSHA,
  CONDUCT_KIND_CODE_OTHER_CHUUSHA
} from "@/lib/models/conduct-kind";
import {
  getCurrentEventId,
  listAvailableKouhi,
  listAvailableKoukikourei,
  listAvailableRoujin,
  listAvailableShahokokuho,
  getHokenInfoForVisit,
  getPatientOrThrow,
  NotFoundError
} from "@/lib/server/patient-service";
import {
  normalizeJsonMemo,
  normalizePatientMemo,
  mapPatient,
  mapVisit,
  mapWqueue,
  type PatientRow,
  type VisitRow,
  type WqueueRow
} from "@/lib/server/model-mappers";


interface NumberRow extends RowDataPacket {
  value: number;
}

interface AppEventRow extends RowDataPacket {
  appEventId: number;
  createdAt: string;
  model: string;
  kind: string;
  data: string;
}

export class AppOperationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "AppOperationError";
  }
}

interface VisitPatientRow extends RowDataPacket {
  visitId: number;
  visitPatientId: number;
  visitedAt: string;
  shahokokuhoId: number;
  roujinId: number;
  kouhi1Id: number;
  kouhi2Id: number;
  kouhi3Id: number;
  koukikoureiId: number;
  attributes: unknown;
  patientId: number;
  patientLastName: string;
  patientFirstName: string;
  patientLastNameYomi: string;
  patientFirstNameYomi: string;
  sex: string;
  birthday: string;
  address: string;
  phone: string;
  memo: unknown;
}

interface TextRow extends RowDataPacket {
  textId: number;
  visitId: number;
  content: string;
  memo: unknown;
}

interface DrugExRow extends RowDataPacket {
  drugId: number;
  visitId: number;
  iyakuhincode: number;
  amount: number;
  usageText: string;
  days: number;
  categoryStore: number;
  prescribed: number;
  masterIyakuhincode: number;
  masterYakkacode: string;
  masterName: string;
  masterYomi: string;
  masterUnit: string;
  masterYakkaStore: string;
  masterMadoku: string;
  masterKouhatsu: string;
  masterZaikei: string;
  masterValidFrom: string;
  masterValidUpto: string;
  masterSenteiRyouyouKubun: number;
  masterIppanmei: string;
  masterIppanmeicode: string;
  masterChoukiShuusaihinKanren: number;
  masterIppanmeiShohouKasanKubun: number;
}

interface ShinryouExRow extends RowDataPacket {
  shinryouId: number;
  visitId: number;
  shinryoucode: number;
  memo: string | null;
  masterShinryoucode: number;
  masterName: string;
  masterTensuuStore: string;
  masterTensuuShikibetsu: string;
  masterShuukeisaki: string;
  masterHoukatsukensa: string;
  masterOushinkubun: string;
  masterKensagroup: string;
  masterValidFrom: string;
  masterValidUpto: string;
  masterChuukasan: number | null;
  masterChuukasanOrder: string | null;
}

interface ConductRow extends RowDataPacket {
  conductId: number;
  visitId: number;
  kindStore: number;
}

interface GazouLabelRow extends RowDataPacket {
  label: string;
}

interface ConductShinryouRow extends RowDataPacket {
  conductShinryouId: number;
  conductId: number;
  shinryoucode: number;
  memo: string | null;
  masterShinryoucode: number;
  masterName: string;
  masterTensuuStore: string;
  masterTensuuShikibetsu: string;
  masterShuukeisaki: string;
  masterHoukatsukensa: string;
  masterOushinkubun: string;
  masterKensagroup: string;
  masterValidFrom: string;
  masterValidUpto: string;
  masterChuukasan: number | null;
  masterChuukasanOrder: string | null;
}

interface ConductDrugRow extends RowDataPacket {
  conductDrugId: number;
  conductId: number;
  iyakuhincode: number;
  amount: number;
  masterIyakuhincode: number;
  masterYakkacode: string;
  masterName: string;
  masterYomi: string;
  masterUnit: string;
  masterYakkaStore: string;
  masterMadoku: string;
  masterKouhatsu: string;
  masterZaikei: string;
  masterValidFrom: string;
  masterValidUpto: string;
  masterSenteiRyouyouKubun: number;
  masterIppanmei: string;
  masterIppanmeicode: string;
  masterChoukiShuusaihinKanren: number;
  masterIppanmeiShohouKasanKubun: number;
}

interface ConductKizaiRow extends RowDataPacket {
  conductKizaiId: number;
  conductId: number;
  kizaicode: number;
  amount: number;
  masterKizaicode: number;
  masterName: string;
  masterYomi: string;
  masterUnit: string;
  masterKingakuStore: string;
  masterValidFrom: string;
  masterValidUpto: string;
}

interface ChargeRow extends RowDataPacket {
  visitId: number;
  charge: number;
}

interface PaymentRow extends RowDataPacket {
  visitId: number;
  amount: number;
  paytime: string;
}

interface AppointTimeRow extends RowDataPacket {
  appointTimeId: number;
  date: string;
  fromTime: string;
  untilTime: string;
  kind: string;
  capacity: number;
}

interface AppointRow extends RowDataPacket {
  appointId: number;
  appointTimeId: number;
  patientName: string;
  patientId: number;
  memo: string;
}

function serializeJsonMemo(memo: Record<string, unknown> | undefined): string | null {
  return memo ? JSON.stringify(memo) : null;
}

function normalizeTextMemo(memo: unknown): string | undefined {
  if (memo == null || memo === "") {
    return undefined;
  }
  if (typeof memo === "string") {
    return memo;
  }
  // mysql2 auto-parses JSON columns; convert back to string
  if (typeof memo === "object") {
    return JSON.stringify(memo);
  }
  return String(memo);
}

function serializeJsonObject(
  value: Record<string, unknown> | undefined
): string | null {
  return value ? JSON.stringify(value) : null;
}

function mapConductKind(kind: number): ConductKind {
  switch (kind) {
    case CONDUCT_KIND_CODE_HIKA_CHUUSHA:
      return { HikaChuusha: {} };
    case CONDUCT_KIND_CODE_JOUMYAKU_CHUUSHA:
      return { JoumyakuChuusha: {} };
    case CONDUCT_KIND_CODE_OTHER_CHUUSHA:
      return { OtherChuusha: {} };
    case CONDUCT_KIND_CODE_GAZOU:
      return { Gazou: {} };
    default:
      throw new Error(`Unknown conduct kind: ${kind}`);
  }
}

export async function listWqueueFullPayload(): Promise<
  [number, Wqueue[], Record<number, Visit>, Record<number, Patient>]
> {
  return withTransaction(async (conn) => {
    const gen = await getCurrentEventId(conn);
    const wqueueRows = await queryRows<WqueueRow>(
      conn,
      `
        SELECT visit_id AS visitId, wait_state AS waitState
        FROM wqueue
        ORDER BY visit_id
      `
    );
    const wqueueList = wqueueRows.map(mapWqueue);
    const visitIds = [...new Set(wqueueList.map((item) => item.visitId))];

    const visitMap: Record<number, Visit> = {};
    if (visitIds.length > 0) {
      const visitRows = await queryRows<VisitRow>(
        conn,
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
          WHERE visit_id IN (?)
        `,
        [visitIds]
      );
      visitRows.forEach((row) => {
        visitMap[row.visitId] = mapVisit(row);
      });
    }

    const patientIds = [
      ...new Set(Object.values(visitMap).map((visit) => visit.patientId))
    ];
    const patientMap: Record<number, Patient> = {};
    if (patientIds.length > 0) {
      const patientRows = await queryRows<PatientRow>(
        conn,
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
          WHERE patient_id IN (?)
        `,
        [patientIds]
      );
      patientRows.forEach((row) => {
        patientMap[row.patientId] = mapPatient(row);
      });
    }

    return [gen, wqueueList, visitMap, patientMap];
  });
}

export async function listRecentVisitFull(
  offset: number,
  count: number
): Promise<Array<{ visit: Visit; patient: Patient }>> {
  const pool = getMysqlPool();
  const rows = await queryRows<VisitPatientRow>(
    pool,
    `
      SELECT
        v.visit_id AS visitId,
        v.patient_id AS visitPatientId,
        v.v_datetime AS visitedAt,
        v.shahokokuho_id AS shahokokuhoId,
        v.roujin_id AS roujinId,
        v.kouhi_1_id AS kouhi1Id,
        v.kouhi_2_id AS kouhi2Id,
        v.kouhi_3_id AS kouhi3Id,
        v.koukikourei_id AS koukikoureiId,
        v.attributes AS attributes,
        p.patient_id AS patientId,
        p.last_name AS patientLastName,
        p.first_name AS patientFirstName,
        p.last_name_yomi AS patientLastNameYomi,
        p.first_name_yomi AS patientFirstNameYomi,
        p.sex,
        p.birth_day AS birthday,
        p.address,
        p.phone,
        p.memo
      FROM visit v
      INNER JOIN patient p ON v.patient_id = p.patient_id
      ORDER BY v.visit_id DESC
      LIMIT ?
      OFFSET ?
    `,
    [count, offset]
  );

  return rows.map((row) => {
    const visit = visitSchema.parse({
      visitId: row.visitId,
      patientId: row.visitPatientId,
      visitedAt: row.visitedAt,
      shahokokuhoId: row.shahokokuhoId,
      roujinId: row.roujinId,
      kouhi1Id: row.kouhi1Id,
      kouhi2Id: row.kouhi2Id,
      kouhi3Id: row.kouhi3Id,
      koukikoureiId: row.koukikoureiId,
      attributes: normalizeJsonMemo(row.attributes)
    });
    const patient = patientSchema.parse({
      patientId: row.patientId,
      lastName: row.patientLastName,
      firstName: row.patientFirstName,
      lastNameYomi: row.patientLastNameYomi,
      firstNameYomi: row.patientFirstNameYomi,
      sex: row.sex,
      birthday: row.birthday,
      address: row.address,
      phone: row.phone,
      memo: normalizePatientMemo(row.memo)
    });
    return { visit, patient };
  });
}

export async function listVisitIdByPatientReverse(
  patientId: number,
  offset: number,
  count: number
): Promise<number[]> {
  const pool = getMysqlPool();
  const rows = await queryRows<RowDataPacket & { visitId: number }>(
    pool,
    `
      SELECT visit_id AS visitId
      FROM visit
      WHERE patient_id = ?
      ORDER BY visit_id DESC
      LIMIT ?
      OFFSET ?
    `,
    [patientId, count, offset]
  );
  return rows.map((row) => row.visitId);
}

export async function listVisitByDate(date: string): Promise<Visit[]> {
  const pool = getMysqlPool();
  const rows = await queryRows<VisitRow>(
    pool,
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
      WHERE DATE(v_datetime) = DATE(?)
      ORDER BY visit_id
    `,
    [date]
  );
  return rows.map(mapVisit);
}

export async function listRecentVisit(
  offset: number,
  count: number
): Promise<Visit[]> {
  const pool = getMysqlPool();
  const rows = await queryRows<VisitRow>(
    pool,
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
      ORDER BY visit_id DESC
      LIMIT ?
      OFFSET ?
    `,
    [count, offset]
  );
  return rows.map(mapVisit);
}

export async function countVisitsByPatient(
  patientId: number
): Promise<number> {
  const pool = getMysqlPool();
  const rows = await queryRows<NumberRow>(
    pool,
    `
      SELECT COUNT(*) AS value
      FROM visit
      WHERE patient_id = ?
    `,
    [patientId]
  );
  return rows.length > 0 ? rows[0].value : 0;
}

export async function startVisitWithPatient(
  patientId: number,
  at: string,
  conn: PoolConnection
): Promise<Broadcasting<Visit>> {
  const broadcasts: PendingBroadcast[] = [];
  const [shahokokuhoList, koukikoureiList, roujinList, kouhiList] =
    await Promise.all([
      listAvailableShahokokuho(patientId, at, conn),
      listAvailableKoukikourei(patientId, at, conn),
      listAvailableRoujin(patientId, at, conn),
      listAvailableKouhi(patientId, at, conn)
    ]);
  const hokenIdSet: HokenIdSet = {
    shahokokuhoId:
      shahokokuhoList.length > 0
        ? shahokokuhoList[shahokokuhoList.length - 1].shahokokuhoId
        : 0,
    koukikoureiId:
      koukikoureiList.length > 0
        ? koukikoureiList[koukikoureiList.length - 1].koukikoureiId
        : 0,
    roujinId:
      roujinList.length > 0 ? roujinList[roujinList.length - 1].roujinId : 0,
    kouhi1Id: kouhiList.length > 0 ? kouhiList[0].kouhiId : 0,
    kouhi2Id: kouhiList.length > 1 ? kouhiList[1].kouhiId : 0,
    kouhi3Id: kouhiList.length > 2 ? kouhiList[2].kouhiId : 0
  };
  const visit = await startVisitWithHoken(
    conn,
    patientId,
    at,
    hokenIdSet,
    broadcasts
  );
  return { value: visit, broadcasts };
}

async function startVisitWithHoken(
  conn: PoolConnection,
  patientId: number,
  at: string,
  hokenIdSet: HokenIdSet,
  broadcasts: PendingBroadcast[]
): Promise<Visit> {
  const [result] = await conn.query<ResultSetHeader>(
    `
      INSERT INTO visit (
        patient_id, v_datetime, shahokokuho_id, roujin_id,
        kouhi_1_id, kouhi_2_id, kouhi_3_id, koukikourei_id, attributes
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
    `,
    [
      patientId,
      at,
      hokenIdSet.shahokokuhoId,
      hokenIdSet.roujinId,
      hokenIdSet.kouhi1Id,
      hokenIdSet.kouhi2Id,
      hokenIdSet.kouhi3Id,
      hokenIdSet.koukikoureiId,
      null
    ]
  );
  const visitId = result.insertId;
  await conn.query<ResultSetHeader>(
    `
      INSERT INTO wqueue (visit_id, wait_state)
      VALUES (?, ?)
    `,
    [visitId, 0]
  );
  const visit = await getVisit(conn, visitId);
  const visitAppEventId = await insertAppEvent(conn, "visit", "created", visit);
  broadcasts.push({
    appEventId: visitAppEventId,
    model: "visit",
    kind: "created",
    data: visit
  });
  const wqueueRows = await queryRows<WqueueRow>(
    conn,
    `SELECT visit_id AS visitId, wait_state AS waitState FROM wqueue WHERE visit_id = ?`,
    [visitId]
  );
  if (wqueueRows.length > 0) {
    const wqueue = mapWqueue(wqueueRows[0]);
    const wqueueAppEventId = await insertAppEvent(
      conn,
      "wqueue",
      "created",
      wqueue
    );
    broadcasts.push({
      appEventId: wqueueAppEventId,
      model: "wqueue",
      kind: "created",
      data: wqueue
    });
  }
  return visit;
}

export async function startVisitWithHokenIds(
  patientId: number,
  at: string,
  hokenIdSet: HokenIdSet,
  conn: PoolConnection
): Promise<Broadcasting<Visit>> {
  const broadcasts: PendingBroadcast[] = [];
  const visit = await startVisitWithHoken(
    conn,
    patientId,
    at,
    hokenIdSet,
    broadcasts
  );
  return { value: visit, broadcasts };
}

export async function updateVisitHokenIds(
  visitId: number,
  hokenIds: HokenIdSet,
  conn: PoolConnection
): Promise<Broadcasting<void>> {
  const broadcasts: PendingBroadcast[] = [];
  await conn.query(
    `
      UPDATE visit SET
        shahokokuho_id = ?,
        koukikourei_id = ?,
        roujin_id = ?,
        kouhi_1_id = ?,
        kouhi_2_id = ?,
        kouhi_3_id = ?
      WHERE visit_id = ?
    `,
    [
      hokenIds.shahokokuhoId,
      hokenIds.koukikoureiId,
      hokenIds.roujinId,
      hokenIds.kouhi1Id,
      hokenIds.kouhi2Id,
      hokenIds.kouhi3Id,
      visitId
    ]
  );
  const updated = await getVisit(conn, visitId);
  const appEventId = await insertAppEvent(conn, "visit", "updated", updated);
  broadcasts.push({
    appEventId,
    model: "visit",
    kind: "updated",
    data: updated
  });
  return { value: undefined, broadcasts };
}

export async function insertVisitText(
  input: {
    visitId: number;
    content: string;
    memo?: string | null;
  },
  conn: PoolConnection
): Promise<Broadcasting<Text>> {
  const broadcasts: PendingBroadcast[] = [];
  const memoValue = input.memo || null;
  const [result] = await conn.query<ResultSetHeader>(
    `
      INSERT INTO visit_text (visit_id, content, memo)
      VALUES (?, ?, ?)
    `,
    [input.visitId, input.content, memoValue]
  );
  const textId = result.insertId;
  const rows = await queryRows<TextRow>(
    conn,
    `
      SELECT
        text_id AS textId,
        visit_id AS visitId,
        content,
        memo
      FROM visit_text
      WHERE text_id = ?
    `,
    [textId]
  );
  if (rows.length === 0) {
    throw new Error("Failed to load inserted text");
  }
  const t = textSchema.parse({
    ...rows[0],
    memo: normalizeTextMemo(rows[0].memo)
  });
  const appEventId = await insertAppEvent(conn, "text", "created", t);
  broadcasts.push({ appEventId, model: "text", kind: "created", data: t });
  return { value: t, broadcasts };
}

export async function updateVisit(
  visit: Visit,
  conn: PoolConnection
): Promise<Broadcasting<void>> {
  const broadcasts: PendingBroadcast[] = [];
  const [result] = await conn.query<ResultSetHeader>(
    `
      UPDATE visit
      SET
        patient_id = ?,
        v_datetime = ?,
        shahokokuho_id = ?,
        roujin_id = ?,
        kouhi_1_id = ?,
        kouhi_2_id = ?,
        kouhi_3_id = ?,
        koukikourei_id = ?,
        attributes = ?
      WHERE visit_id = ?
    `,
    [
      visit.patientId,
      visit.visitedAt,
      visit.shahokokuhoId,
      visit.roujinId,
      visit.kouhi1Id,
      visit.kouhi2Id,
      visit.kouhi3Id,
      visit.koukikoureiId,
      serializeJsonObject(visit.attributes),
      visit.visitId
    ]
  );
  if (result.affectedRows === 0) {
    throw new NotFoundError(`Visit ${visit.visitId} not found`);
  }
  const updated = await getVisit(conn, visit.visitId);
  const appEventId = await insertAppEvent(conn, "visit", "updated", updated);
  broadcasts.push({
    appEventId,
    model: "visit",
    kind: "updated",
    data: updated
  });
  return { value: undefined, broadcasts };
}

export async function updateText(
  input: Text,
  conn: PoolConnection
): Promise<Broadcasting<void>> {
  const broadcasts: PendingBroadcast[] = [];
  const [result] = await conn.query<ResultSetHeader>(
    `
      UPDATE visit_text
      SET content = ?, memo = ?
      WHERE text_id = ?
    `,
    [input.content, input.memo || null, input.textId]
  );
  if (result.affectedRows === 0) {
    throw new NotFoundError(`Text ${input.textId} not found`);
  }
  const appEventId = await insertAppEvent(conn, "text", "updated", input);
  broadcasts.push({ appEventId, model: "text", kind: "updated", data: input });
  return { value: undefined, broadcasts };
}

export async function deleteText(
  textId: number,
  conn: PoolConnection
): Promise<Broadcasting<void>> {
  const broadcasts: PendingBroadcast[] = [];
  const textRows = await queryRows<TextRow>(
    conn,
    `SELECT text_id AS textId, visit_id AS visitId, content, memo FROM visit_text WHERE text_id = ?`,
    [textId]
  );
  if (textRows.length === 0) {
    throw new NotFoundError(`Text ${textId} not found`);
  }
  const text = textSchema.parse({
    ...textRows[0],
    memo: normalizeTextMemo(textRows[0].memo)
  });
  await conn.query<ResultSetHeader>(
    `DELETE FROM visit_text WHERE text_id = ?`,
    [textId]
  );
  const appEventId = await insertAppEvent(conn, "text", "deleted", text);
  broadcasts.push({ appEventId, model: "text", kind: "deleted", data: text });
  return { value: undefined, broadcasts };
}

export async function enterPayment(
  input: {
    visitId: number;
    amount: number;
    paytime: string;
  },
  conn: PoolConnection
): Promise<Broadcasting<void>> {
  const broadcasts: PendingBroadcast[] = [];
  await conn.query(
    `
      INSERT INTO visit_payment (visit_id, amount, paytime)
      VALUES (?, ?, ?)
    `,
    [input.visitId, input.amount, input.paytime]
  );
  const payment = {
    visitId: input.visitId,
    amount: input.amount,
    paytime: input.paytime
  };
  const appEventId = await insertAppEvent(conn, "payment", "created", payment);
  broadcasts.push({
    appEventId,
    model: "payment",
    kind: "created",
    data: payment
  });
  return { value: undefined, broadcasts };
}

export async function getCharge(visitId: number): Promise<
  ReturnType<typeof chargeSchema.parse>
> {
  const pool = getMysqlPool();
  const rows = await queryRows<ChargeRow>(
    pool,
    `
      SELECT visit_id AS visitId, charge
      FROM visit_charge
      WHERE visit_id = ?
      LIMIT 1
    `,
    [visitId]
  );
  if (rows.length === 0) {
    throw new NotFoundError(`Charge for visit ${visitId} not found`);
  }
  return chargeSchema.parse(rows[0]);
}

export async function getHokenInfoForVisitId(visitId: number) {
  const pool = getMysqlPool();
  const visit = await getVisit(pool, visitId);
  return getHokenInfoForVisit(visit, pool);
}

export async function getNextAppEventId(): Promise<number> {
  const pool = getMysqlPool();
  const rows = await queryRows<RowDataPacket & { appEventId: number }>(
    pool,
    `
      SELECT app_event_id AS appEventId
      FROM app_event
      ORDER BY app_event_id DESC
      LIMIT 1
    `,
    []
  );
  return rows.length > 0 ? rows[0].appEventId + 1 : 0;
}

export async function listAppEventSince(from: number): Promise<AppEvent[]> {
  const pool = getMysqlPool();
  const rows = await queryRows<AppEventRow>(
    pool,
    `
      SELECT
        app_event_id AS appEventId,
        created_at AS createdAt,
        model,
        kind,
        data
      FROM app_event
      WHERE app_event_id >= ?
      ORDER BY app_event_id
    `,
    [from]
  );
  const data = rows.map((row) => ({
    appEventId: row.appEventId,
    createdAt: row.createdAt,
    model: row.model,
    kind: row.kind,
    data: typeof row.data === "string" ? row.data : JSON.stringify(row.data),
  }));
  return appEventSchema.array().parse(data);
}

export async function findLastPaymentForVisit(
  visitId: number
): Promise<ReturnType<typeof paymentSchema.parse> | null> {
  const pool = getMysqlPool();
  const rows = await queryRows<PaymentRow>(
    pool,
    `
      SELECT visit_id AS visitId, amount, paytime
      FROM visit_payment
      WHERE visit_id = ?
      ORDER BY paytime DESC
      LIMIT 1
    `,
    [visitId]
  );
  return rows.length > 0 ? paymentSchema.parse(rows[0]) : null;
}

export async function enterWqueue(
  input: Wqueue,
  conn: PoolConnection
): Promise<Broadcasting<void>> {
  const broadcasts: PendingBroadcast[] = [];
  await conn.query(
    `
      INSERT INTO wqueue (visit_id, wait_state)
      VALUES (?, ?)
    `,
    [input.visitId, input.waitState]
  );
  const appEventId = await insertAppEvent(conn, "wqueue", "created", input);
  broadcasts.push({
    appEventId,
    model: "wqueue",
    kind: "created",
    data: input
  });
  return { value: undefined, broadcasts };
}

export async function updateWqueue(
  input: Wqueue,
  conn: PoolConnection
): Promise<Broadcasting<void>> {
  const broadcasts: PendingBroadcast[] = [];
  const [result] = await conn.query<ResultSetHeader>(
    `
      UPDATE wqueue
      SET wait_state = ?
      WHERE visit_id = ?
    `,
    [input.waitState, input.visitId]
  );
  if (result.affectedRows === 0) {
    throw new NotFoundError(`Wqueue ${input.visitId} not found`);
  }
  const appEventId = await insertAppEvent(conn, "wqueue", "updated", input);
  broadcasts.push({
    appEventId,
    model: "wqueue",
    kind: "updated",
    data: input
  });
  return { value: undefined, broadcasts };
}

async function deleteVisitWithChecks(
  conn: PoolConnection,
  visitId: number,
  receptionOnly: boolean,
  broadcasts: PendingBroadcast[]
): Promise<void> {
  if (receptionOnly) {
    const rows = await queryRows<WqueueRow>(
      conn,
      `
        SELECT
          visit_id AS visitId,
          wait_state AS waitState
        FROM wqueue
        WHERE visit_id = ?
        LIMIT 1
      `,
      [visitId]
    );
    const wq = rows.length > 0 ? mapWqueue(rows[0]) : null;
    if (!wq || wq.waitState !== 0) {
      throw new AppOperationError("診察待ちでないので削除できません。");
    }
  }

  const checks: Array<[string, string]> = [
    ["visit_text", "テキストがあるため、削除できません。"],
    ["visit_drug", "処方があるため、削除できません。"],
    ["visit_shinryou", "診療行為があるため、削除できません。"],
    ["visit_conduct", "処置があるため、削除できません。"]
  ];

  for (const [table, message] of checks) {
    const rows = await queryRows<NumberRow>(
      conn,
      `SELECT COUNT(*) AS value FROM ${table} WHERE visit_id = ?`,
      [visitId]
    );
    if (rows[0].value > 0) {
      throw new AppOperationError(message);
    }
  }

  const payments = await queryRows<PaymentRow>(
    conn,
    `
      SELECT visit_id AS visitId, amount, paytime
      FROM visit_payment
      WHERE visit_id = ?
      ORDER BY paytime
    `,
    [visitId]
  );
  for (const payment of payments) {
    if (payment.amount > 0) {
      throw new AppOperationError("領主筋があるので、削除できません。");
    }
  }

  const wqueueRows = await queryRows<WqueueRow>(
    conn,
    `SELECT visit_id AS visitId, wait_state AS waitState FROM wqueue WHERE visit_id = ?`,
    [visitId]
  );
  const chargeRows = await queryRows<ChargeRow>(
    conn,
    `SELECT visit_id AS visitId, charge FROM visit_charge WHERE visit_id = ? LIMIT 1`,
    [visitId]
  );
  const visit = await getVisit(conn, visitId);

  for (const payment of payments) {
    const paymentData = paymentSchema.parse(payment);
    const appEventId = await insertAppEvent(
      conn,
      "payment",
      "deleted",
      paymentData
    );
    broadcasts.push({
      appEventId,
      model: "payment",
      kind: "deleted",
      data: paymentData
    });
  }
  await conn.query(`DELETE FROM visit_payment WHERE visit_id = ?`, [visitId]);
  for (const wq of wqueueRows) {
    const wqueueData = mapWqueue(wq);
    const appEventId = await insertAppEvent(
      conn,
      "wqueue",
      "deleted",
      wqueueData
    );
    broadcasts.push({
      appEventId,
      model: "wqueue",
      kind: "deleted",
      data: wqueueData
    });
  }
  await conn.query(`DELETE FROM wqueue WHERE visit_id = ?`, [visitId]);
  await conn.query(`DELETE FROM onshi WHERE visit_id = ?`, [visitId]);
  for (const charge of chargeRows) {
    const chargeData = chargeSchema.parse(charge);
    const appEventId = await insertAppEvent(
      conn,
      "charge",
      "deleted",
      chargeData
    );
    broadcasts.push({
      appEventId,
      model: "charge",
      kind: "deleted",
      data: chargeData
    });
  }
  await conn.query(`DELETE FROM visit_charge WHERE visit_id = ?`, [visitId]);
  const [result] = await conn.query<ResultSetHeader>(
    `DELETE FROM visit WHERE visit_id = ?`,
    [visitId]
  );
  if (result.affectedRows === 0) {
    throw new NotFoundError(`Visit ${visitId} not found`);
  }
  const appEventId = await insertAppEvent(conn, "visit", "deleted", visit);
  broadcasts.push({
    appEventId,
    model: "visit",
    kind: "deleted",
    data: visit
  });
}

export async function deleteVisit(
  visitId: number,
  conn: PoolConnection
): Promise<Broadcasting<void>> {
  const broadcasts: PendingBroadcast[] = [];
  await deleteVisitWithChecks(conn, visitId, false, broadcasts);
  return { value: undefined, broadcasts };
}

export async function deleteVisitFromReception(
  visitId: number,
  conn: PoolConnection
): Promise<Broadcasting<void>> {
  const broadcasts: PendingBroadcast[] = [];
  await deleteVisitWithChecks(conn, visitId, true, broadcasts);
  return { value: undefined, broadcasts };
}

export async function listAppointTimeFilled(
  date: string
): Promise<{ gen: number; entries: Array<{ appointTime: AppointTime; appoints: Appoint[] }> }> {
  return withTransaction(async (conn) => {
    const gen = await getCurrentEventId(conn);
    const appointTimeRows = await queryRows<AppointTimeRow>(
      conn,
      `
        SELECT
          appoint_time_id AS appointTimeId,
          date,
          from_time AS fromTime,
          until_time AS untilTime,
          kind,
          capacity
        FROM appoint_time
        WHERE date = DATE(?)
        ORDER BY date, from_time
      `,
      [date]
    );
    const entries: Array<{ appointTime: AppointTime; appoints: Appoint[] }> =
      [];
    for (const row of appointTimeRows) {
      const appointTime = appointTimeSchema.parse(row);
      const appointRows = await queryRows<AppointRow>(
        conn,
        `
          SELECT
            appoint_id AS appointId,
            appoint_time_id AS appointTimeId,
            patient_name AS patientName,
            patient_id AS patientId,
            memo
          FROM appoint
          WHERE appoint_time_id = ?
          ORDER BY appoint_id
        `,
        [appointTime.appointTimeId]
      );
      const appoints = appointRows.map((appointRow) =>
        appointSchema.parse({
          ...appointRow,
          memo: appointRow.memo ?? ""
        })
      );
      entries.push({ appointTime, appoints });
    }
    return { gen, entries };
  });
}

async function getVisit(conn: Queryable, visitId: number): Promise<Visit> {
  const rows = await queryRows<VisitRow>(
    conn,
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
      WHERE visit_id = ?
    `,
    [visitId]
  );
  if (rows.length === 0) {
    throw new NotFoundError(`Visit ${visitId} not found`);
  }
  return mapVisit(rows[0]);
}

export async function getVisitById(visitId: number): Promise<Visit> {
  const pool = getMysqlPool();
  return getVisit(pool, visitId);
}

export async function getVisitExById(visitId: number): Promise<VisitEx> {
  const list = await batchGetVisitEx([visitId]);
  if (list.length === 0) {
    throw new NotFoundError(`Visit ${visitId} not found`);
  }
  return list[0];
}

export async function batchGetVisit(
  visitIds: number[]
): Promise<Record<number, Visit>> {
  if (visitIds.length === 0) {
    return {};
  }
  const pool = getMysqlPool();
  const result: Record<number, Visit> = {};
  for (const visitId of visitIds) {
    result[visitId] = await getVisit(pool, visitId);
  }
  return result;
}

async function listTextsForVisit(
  conn: Queryable,
  visitId: number
): Promise<Text[]> {
  const rows = await queryRows<TextRow>(
    conn,
    `
      SELECT
        text_id AS textId,
        visit_id AS visitId,
        content,
        memo
      FROM visit_text
      WHERE visit_id = ?
      ORDER BY text_id
    `,
    [visitId]
  );
  return rows.map((row) =>
    textSchema.parse({ ...row, memo: normalizeTextMemo(row.memo) })
  );
}

export async function getTextById(textId: number): Promise<Text> {
  const pool = getMysqlPool();
  const rows = await queryRows<TextRow>(
    pool,
    `
      SELECT
        text_id AS textId,
        visit_id AS visitId,
        content,
        memo
      FROM visit_text
      WHERE text_id = ?
      LIMIT 1
    `,
    [textId]
  );
  if (rows.length === 0) {
    throw new NotFoundError(`Text ${textId} not found`);
  }
  return textSchema.parse({
    ...rows[0],
    memo: normalizeTextMemo(rows[0].memo)
  });
}

export async function listTextForVisit(visitId: number): Promise<Text[]> {
  const pool = getMysqlPool();
  return listTextsForVisit(pool, visitId);
}

export async function listVisitByPatientReverse(
  patientId: number,
  offset: number,
  count: number
): Promise<Visit[]> {
  const pool = getMysqlPool();
  const rows = await queryRows<VisitRow>(
    pool,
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
      WHERE patient_id = ?
      ORDER BY visit_id DESC
      LIMIT ?
      OFFSET ?
    `,
    [patientId, count, offset]
  );
  return rows.map(mapVisit);
}

export async function listVisitByMonth(
  year: number,
  month: number
): Promise<Visit[]> {
  const pool = getMysqlPool();
  const rows = await queryRows<VisitRow>(
    pool,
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
      WHERE YEAR(v_datetime) = ? AND MONTH(v_datetime) = ?
      ORDER BY v_datetime
    `,
    [year, month]
  );
  return rows.map(mapVisit);
}

export async function listVisitIdByPatientAndMonth(
  patientId: number,
  year: number,
  month: number
): Promise<number[]> {
  const pool = getMysqlPool();
  const rows = await queryRows<RowDataPacket & { visitId: number }>(
    pool,
    `
      SELECT visit_id AS visitId
      FROM visit
      WHERE patient_id = ? AND YEAR(v_datetime) = ? AND MONTH(v_datetime) = ?
      ORDER BY visit_id
    `,
    [patientId, year, month]
  );
  return rows.map((row) => row.visitId);
}

export async function listVisitIdByDateIntervalAndPatient(
  from: string,
  upto: string,
  patientId: number
): Promise<number[]> {
  const pool = getMysqlPool();
  const rows = await queryRows<RowDataPacket & { visitId: number }>(
    pool,
    `
      SELECT visit_id AS visitId
      FROM visit
      WHERE DATE(?) <= DATE(v_datetime)
        AND DATE(v_datetime) <= DATE(?)
        AND patient_id = ?
      ORDER BY visit_id
    `,
    [from, upto, patientId]
  );
  return rows.map((row) => row.visitId);
}

// 患者が指定の診療行為（shinryoucode）を算定した受診日を古い順で返す。
// シスタチンＣ等の「初回／前回実施年月日」判定に使う。
export async function listVisitDatesByPatientAndShinryoucode(
  patientId: number,
  shinryoucode: number
): Promise<string[]> {
  const pool = getMysqlPool();
  const rows = await queryRows<RowDataPacket & { visitedDate: string }>(
    pool,
    `
      SELECT DATE(v.v_datetime) AS visitedDate
      FROM visit_shinryou vs
      JOIN visit v ON v.visit_id = vs.visit_id
      WHERE v.patient_id = ? AND vs.shinryoucode = ?
      ORDER BY v.v_datetime
    `,
    [patientId, shinryoucode]
  );
  return rows.map((row) => String(row.visitedDate).substring(0, 10));
}

export async function listVisitIdInDateInterval(
  from: string,
  upto: string
): Promise<number[]> {
  const pool = getMysqlPool();
  const rows = await queryRows<RowDataPacket & { visitId: number }>(
    pool,
    `
      SELECT visit_id AS visitId
      FROM visit
      WHERE DATE(?) <= DATE(v_datetime) AND DATE(v_datetime) <= DATE(?)
      ORDER BY visit_id
    `,
    [from, upto]
  );
  return rows.map((row) => row.visitId);
}

export async function listPaymentForVisit(visitId: number): Promise<
  ReturnType<typeof paymentSchema.parse>[]
> {
  const pool = getMysqlPool();
  const rows = await queryRows<PaymentRow>(
    pool,
    `
      SELECT
        visit_id AS visitId,
        amount,
        paytime
      FROM visit_payment
      WHERE visit_id = ?
      ORDER BY paytime
    `,
    [visitId]
  );
  return rows.map((row) => paymentSchema.parse(row));
}

export async function listWqueue(): Promise<Wqueue[]> {
  const pool = getMysqlPool();
  const rows = await queryRows<WqueueRow>(
    pool,
    `
      SELECT
        visit_id AS visitId,
        wait_state AS waitState
      FROM wqueue
      ORDER BY visit_id
    `,
    []
  );
  return rows.map(mapWqueue);
}

export async function findWqueue(visitId: number): Promise<Wqueue | null> {
  const pool = getMysqlPool();
  const rows = await queryRows<WqueueRow>(
    pool,
    `
      SELECT
        visit_id AS visitId,
        wait_state AS waitState
      FROM wqueue
      WHERE visit_id = ?
      LIMIT 1
    `,
    [visitId]
  );
  return rows.length > 0 ? mapWqueue(rows[0]) : null;
}

async function listDrugExForVisit(
  conn: Queryable,
  visitId: number
): Promise<DrugEx[]> {
  const rows = await queryRows<DrugExRow>(
    conn,
    `
      SELECT
        d.drug_id AS drugId,
        d.visit_id AS visitId,
        d.d_iyakuhincode AS iyakuhincode,
        d.d_amount AS amount,
        d.d_usage AS usageText,
        d.d_days AS days,
        d.d_category AS categoryStore,
        d.d_prescribed AS prescribed,
        m.iyakuhincode AS masterIyakuhincode,
        m.yakkacode AS masterYakkacode,
        m.name AS masterName,
        m.yomi AS masterYomi,
        m.unit AS masterUnit,
        m.yakka AS masterYakkaStore,
        m.madoku AS masterMadoku,
        m.kouhatsu AS masterKouhatsu,
        m.zaikei AS masterZaikei,
        m.valid_from AS masterValidFrom,
        m.valid_upto AS masterValidUpto,
        m.sentei_ryouyou_kubun AS masterSenteiRyouyouKubun,
        m.ippanmei AS masterIppanmei,
        m.ippanmeicode AS masterIppanmeicode,
        m.chouki_shuusaihin_kanren AS masterChoukiShuusaihinKanren,
        m.ippanmei_shohou_kasan_kubun AS masterIppanmeiShohouKasanKubun
      FROM visit_drug d
      INNER JOIN visit v ON d.visit_id = v.visit_id
      INNER JOIN iyakuhin_master_arch m
        ON d.d_iyakuhincode = m.iyakuhincode
      WHERE d.visit_id = ?
        AND m.valid_from <= DATE(v.v_datetime)
        AND (m.valid_upto = '0000-00-00' OR DATE(v.v_datetime) <= m.valid_upto)
      ORDER BY d.drug_id
    `,
    [visitId]
  );
  return rows.map((row) =>
    drugExSchema.parse({
      drugId: row.drugId,
      visitId: row.visitId,
      iyakuhincode: row.iyakuhincode,
      amount: Number(row.amount),
      usage: row.usageText,
      days: row.days,
      categoryStore: row.categoryStore,
      prescribed: row.prescribed === 1,
      master: {
        iyakuhincode: row.masterIyakuhincode,
        yakkacode: row.masterYakkacode,
        name: row.masterName,
        yomi: row.masterYomi,
        unit: row.masterUnit,
        yakkaStore: row.masterYakkaStore,
        madoku: row.masterMadoku,
        kouhatsu: row.masterKouhatsu,
        zaikei: row.masterZaikei,
        validFrom: row.masterValidFrom,
        validUpto: row.masterValidUpto,
        senteiRyouyouKubun: row.masterSenteiRyouyouKubun,
        ippanmei: row.masterIppanmei,
        ippanmeicode: row.masterIppanmeicode,
        choukiShuusaihinKanren: row.masterChoukiShuusaihinKanren,
        ippanmeiShohouKasanKubun: row.masterIppanmeiShohouKasanKubun
      }
    })
  );
}

async function listShinryouExForVisit(
  conn: Queryable,
  visitId: number
): Promise<ShinryouEx[]> {
  const rows = await queryRows<ShinryouExRow>(
    conn,
    `
      SELECT
        s.shinryou_id AS shinryouId,
        s.visit_id AS visitId,
        s.shinryoucode,
        s.memo,
        m.shinryoucode AS masterShinryoucode,
        m.name AS masterName,
        m.tensuu AS masterTensuuStore,
        m.tensuu_shikibetsu AS masterTensuuShikibetsu,
        m.shuukeisaki AS masterShuukeisaki,
        m.houkatsukensa AS masterHoukatsukensa,
        m.oushinkubun AS masterOushinkubun,
        m.kensagroup AS masterKensagroup,
        m.valid_from AS masterValidFrom,
        m.valid_upto AS masterValidUpto,
        m.chuukasan AS masterChuukasan,
        m.chuukasan_order AS masterChuukasanOrder
      FROM visit_shinryou s
      INNER JOIN visit v ON s.visit_id = v.visit_id
      INNER JOIN shinryoukoui_master_arch m
        ON s.shinryoucode = m.shinryoucode
      WHERE s.visit_id = ?
        AND m.valid_from <= DATE(v.v_datetime)
        AND (m.valid_upto = '0000-00-00' OR DATE(v.v_datetime) <= m.valid_upto)
      ORDER BY s.shinryoucode
    `,
    [visitId]
  );
  return rows.map((row) =>
    shinryouExSchema.parse({
      shinryouId: row.shinryouId,
      visitId: row.visitId,
      shinryoucode: row.shinryoucode,
      memo: normalizeJsonMemo(row.memo),
      master: {
        shinryoucode: row.masterShinryoucode,
        name: row.masterName,
        tensuuStore: row.masterTensuuStore,
        tensuuShikibetsu: row.masterTensuuShikibetsu,
        shuukeisaki: row.masterShuukeisaki,
        houkatsukensa: row.masterHoukatsukensa,
        oushinkubun: row.masterOushinkubun,
        kensagroup: row.masterKensagroup,
        validFrom: row.masterValidFrom,
        validUpto: row.masterValidUpto,
        chuukasan: row.masterChuukasan ?? undefined,
        chuukasanOrder: row.masterChuukasanOrder ?? undefined
      }
    })
  );
}

async function listConductShinryou(
  conn: Queryable,
  conductId: number
): Promise<ReturnType<typeof conductShinryouExSchema.parse>[]> {
  const rows = await queryRows<ConductShinryouRow>(
    conn,
    `
      SELECT
        s.id AS conductShinryouId,
        s.visit_conduct_id AS conductId,
        s.shinryoucode,
        s.memo,
        m.shinryoucode AS masterShinryoucode,
        m.name AS masterName,
        m.tensuu AS masterTensuuStore,
        m.tensuu_shikibetsu AS masterTensuuShikibetsu,
        m.shuukeisaki AS masterShuukeisaki,
        m.houkatsukensa AS masterHoukatsukensa,
        m.oushinkubun AS masterOushinkubun,
        m.kensagroup AS masterKensagroup,
        m.valid_from AS masterValidFrom,
        m.valid_upto AS masterValidUpto,
        m.chuukasan AS masterChuukasan,
        m.chuukasan_order AS masterChuukasanOrder
      FROM visit_conduct_shinryou s
      INNER JOIN visit_conduct c ON s.visit_conduct_id = c.id
      INNER JOIN visit v ON c.visit_id = v.visit_id
      INNER JOIN shinryoukoui_master_arch m
        ON s.shinryoucode = m.shinryoucode
      WHERE s.visit_conduct_id = ?
        AND m.valid_from <= DATE(v.v_datetime)
        AND (m.valid_upto = '0000-00-00' OR DATE(v.v_datetime) <= m.valid_upto)
      ORDER BY s.id
    `,
    [conductId]
  );
  return rows.map((row) =>
    conductShinryouExSchema.parse({
      conductShinryouId: row.conductShinryouId,
      conductId: row.conductId,
      shinryoucode: row.shinryoucode,
      memo: normalizeJsonMemo(row.memo),
      master: {
        shinryoucode: row.masterShinryoucode,
        name: row.masterName,
        tensuuStore: row.masterTensuuStore,
        tensuuShikibetsu: row.masterTensuuShikibetsu,
        shuukeisaki: row.masterShuukeisaki,
        houkatsukensa: row.masterHoukatsukensa,
        oushinkubun: row.masterOushinkubun,
        kensagroup: row.masterKensagroup,
        validFrom: row.masterValidFrom,
        validUpto: row.masterValidUpto,
        chuukasan: row.masterChuukasan ?? undefined,
        chuukasanOrder: row.masterChuukasanOrder ?? undefined
      }
    })
  );
}

async function listConductDrugs(
  conn: Queryable,
  conductId: number
): Promise<ReturnType<typeof conductDrugExSchema.parse>[]> {
  const rows = await queryRows<ConductDrugRow>(
    conn,
    `
      SELECT
        d.id AS conductDrugId,
        d.visit_conduct_id AS conductId,
        d.iyakuhincode,
        d.amount,
        m.iyakuhincode AS masterIyakuhincode,
        m.yakkacode AS masterYakkacode,
        m.name AS masterName,
        m.yomi AS masterYomi,
        m.unit AS masterUnit,
        m.yakka AS masterYakkaStore,
        m.madoku AS masterMadoku,
        m.kouhatsu AS masterKouhatsu,
        m.zaikei AS masterZaikei,
        m.valid_from AS masterValidFrom,
        m.valid_upto AS masterValidUpto,
        m.sentei_ryouyou_kubun AS masterSenteiRyouyouKubun,
        m.ippanmei AS masterIppanmei,
        m.ippanmeicode AS masterIppanmeicode,
        m.chouki_shuusaihin_kanren AS masterChoukiShuusaihinKanren,
        m.ippanmei_shohou_kasan_kubun AS masterIppanmeiShohouKasanKubun
      FROM visit_conduct_drug d
      INNER JOIN visit_conduct c ON d.visit_conduct_id = c.id
      INNER JOIN visit v ON c.visit_id = v.visit_id
      INNER JOIN iyakuhin_master_arch m
        ON d.iyakuhincode = m.iyakuhincode
      WHERE d.visit_conduct_id = ?
        AND m.valid_from <= DATE(v.v_datetime)
        AND (m.valid_upto = '0000-00-00' OR DATE(v.v_datetime) <= m.valid_upto)
      ORDER BY d.id
    `,
    [conductId]
  );
  return rows.map((row) =>
    conductDrugExSchema.parse({
      conductDrugId: row.conductDrugId,
      conductId: row.conductId,
      iyakuhincode: row.iyakuhincode,
      amount: Number(row.amount),
      master: {
        iyakuhincode: row.masterIyakuhincode,
        yakkacode: row.masterYakkacode,
        name: row.masterName,
        yomi: row.masterYomi,
        unit: row.masterUnit,
        yakkaStore: row.masterYakkaStore,
        madoku: row.masterMadoku,
        kouhatsu: row.masterKouhatsu,
        zaikei: row.masterZaikei,
        validFrom: row.masterValidFrom,
        validUpto: row.masterValidUpto,
        senteiRyouyouKubun: row.masterSenteiRyouyouKubun,
        ippanmei: row.masterIppanmei,
        ippanmeicode: row.masterIppanmeicode,
        choukiShuusaihinKanren: row.masterChoukiShuusaihinKanren,
        ippanmeiShohouKasanKubun: row.masterIppanmeiShohouKasanKubun
      }
    })
  );
}

async function listConductKizai(
  conn: Queryable,
  conductId: number
): Promise<ReturnType<typeof conductKizaiExSchema.parse>[]> {
  const rows = await queryRows<ConductKizaiRow>(
    conn,
    `
      SELECT
        k.id AS conductKizaiId,
        k.visit_conduct_id AS conductId,
        k.kizaicode,
        k.amount,
        m.kizaicode AS masterKizaicode,
        m.name AS masterName,
        m.yomi AS masterYomi,
        m.unit AS masterUnit,
        m.kingaku AS masterKingakuStore,
        m.valid_from AS masterValidFrom,
        m.valid_upto AS masterValidUpto
      FROM visit_conduct_kizai k
      INNER JOIN visit_conduct c ON k.visit_conduct_id = c.id
      INNER JOIN visit v ON c.visit_id = v.visit_id
      INNER JOIN tokuteikizai_master_arch m
        ON k.kizaicode = m.kizaicode
      WHERE k.visit_conduct_id = ?
        AND m.valid_from <= DATE(v.v_datetime)
        AND (m.valid_upto = '0000-00-00' OR DATE(v.v_datetime) <= m.valid_upto)
      ORDER BY k.id
    `,
    [conductId]
  );
  return rows.map((row) =>
    conductKizaiExSchema.parse({
      conductKizaiId: row.conductKizaiId,
      conductId: row.conductId,
      kizaicode: row.kizaicode,
      amount: Number(row.amount),
      master: {
        kizaicode: row.masterKizaicode,
        name: row.masterName,
        yomi: row.masterYomi,
        unit: row.masterUnit,
        kingakuStore: row.masterKingakuStore,
        validFrom: row.masterValidFrom,
        validUpto: row.masterValidUpto
      }
    })
  );
}

async function getConductsForVisit(
  conn: Queryable,
  visitId: number
): Promise<ConductEx[]> {
  const rows = await queryRows<ConductRow>(
    conn,
    `
      SELECT id AS conductId, visit_id AS visitId, kind AS kindStore
      FROM visit_conduct
      WHERE visit_id = ?
      ORDER BY id
    `,
    [visitId]
  );

  return Promise.all(rows.map(async (row) => {
    const [labels, shinryouList, drugs, kizaiList] = await Promise.all([
      queryRows<GazouLabelRow>(
        conn,
        `SELECT label FROM visit_gazou_label WHERE visit_conduct_id = ? LIMIT 1`,
        [row.conductId]
      ),
      listConductShinryou(conn, row.conductId),
      listConductDrugs(conn, row.conductId),
      listConductKizai(conn, row.conductId),
    ]);
    return conductExSchema.parse({
      conductId: row.conductId,
      visitId: row.visitId,
      kind: mapConductKind(row.kindStore),
      gazouLabel: labels.length > 0 ? labels[0].label : undefined,
      shinryouList,
      drugs,
      kizaiList
    });
  }));
}

async function findCharge(
  conn: Queryable,
  visitId: number
): Promise<ReturnType<typeof chargeSchema.parse> | null> {
  const rows = await queryRows<ChargeRow>(
    conn,
    `
      SELECT visit_id AS visitId, charge
      FROM visit_charge
      WHERE visit_id = ?
      ORDER BY visit_id
      LIMIT 1
    `,
    [visitId]
  );
  if (rows.length === 0) {
    return null;
  }
  return chargeSchema.parse(rows[0]);
}

async function findLastPayment(
  conn: Queryable,
  visitId: number
): Promise<ReturnType<typeof paymentSchema.parse> | null> {
  const rows = await queryRows<PaymentRow>(
    conn,
    `
      SELECT visit_id AS visitId, amount, paytime
      FROM visit_payment
      WHERE visit_id = ?
      ORDER BY paytime DESC
      LIMIT 1
    `,
    [visitId]
  );
  if (rows.length === 0) {
    return null;
  }
  return paymentSchema.parse(rows[0]);
}

async function buildVisitEx(
  conn: Queryable,
  visitId: number
): Promise<VisitEx> {
  const visit = await getVisit(conn, visitId);
  const [patient, hoken, texts, drugs, shinryouList, conducts, chargeOption, lastPayment] =
    await Promise.all([
      getPatientOrThrow(visit.patientId, conn),
      getHokenInfoForVisit(visit, conn),
      listTextsForVisit(conn, visitId),
      listDrugExForVisit(conn, visitId),
      listShinryouExForVisit(conn, visitId),
      getConductsForVisit(conn, visitId),
      findCharge(conn, visitId),
      findLastPayment(conn, visitId)
    ]);

  return visitExSchema.parse({
    visitId: visit.visitId,
    visitedAt: visit.visitedAt,
    attributes: visit.attributes,
    patient,
    hoken,
    texts,
    drugs,
    shinryouList,
    conducts,
    chargeOption: chargeOption ?? undefined,
    lastPayment: lastPayment ?? undefined
  });
}

export async function batchGetVisitEx(visitIds: number[]): Promise<VisitEx[]> {
  if (visitIds.length === 0) {
    return [];
  }
  const pool = getMysqlPool();
  return Promise.all(visitIds.map((id) => buildVisitEx(pool, id)));
}
