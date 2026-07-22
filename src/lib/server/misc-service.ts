import type { Pool, PoolConnection, ResultSetHeader, RowDataPacket } from "mysql2/promise";

import { getMysqlPool, queryRows, type Queryable } from "@/lib/server/database";
import { insertAppEvent } from "@/lib/app-event/insert-app-event";
import { eventBroadcaster } from "@/lib/server/event-broadcaster";
import type { Broadcasting, PendingBroadcast } from "@/lib/server/event-broadcaster";
import { forwardHotlineBeepToLegacy } from "@/lib/server/notify-legacy-server";
import { chargeSchema, type Charge } from "@/lib/models/charge";
import {
  createShinryouConductRequestSchema,
  type CreateConductRequest,
  type CreateShinryouConductRequest
} from "@/lib/models/create-shinryou-conduct-request";
import { gazouLabelSchema, type GazouLabel } from "@/lib/models/gazou-label";
import { iyakuhinMasterSchema } from "@/lib/models/iyakuhin-master";
import { koukikoureiSchema, type Koukikourei } from "@/lib/models/koukikourei";
import {
  normalizeJsonMemo,
  mapPatient,
  mapVisit,
  type PatientRow,
  type VisitRow
} from "@/lib/server/model-mappers";
import { paymentSchema, type Payment } from "@/lib/models/payment";
import { prescExampleSchema, type PrescExample } from "@/lib/models/presc-example";
import { shahokokuhoSchema, type Shahokokuho } from "@/lib/models/shahokokuho";
import { shinryouSchema, type Shinryou } from "@/lib/models/shinryou";
import { textSchema, type Text } from "@/lib/models/text";
import {
  countKouhiUsage,
  countKoukikoureiUsage,
  countShahokokuhoUsage,
  enterKoukikourei,
  enterShahokokuho,
  getKoukikourei,
  getShahokokuho,
  updateKoukikourei,
  updateShahokokuho
} from "@/lib/server/hoken-service";
import { NotFoundError } from "@/lib/server/patient-service";
import { DateWrapper } from "../date-wrapper";

export class MiscOperationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "MiscOperationError";
  }
}

interface TextRow extends RowDataPacket {
  textId: number;
  visitId: number;
  content: string;
  memo: unknown;
}

function stringifyMemo(memo: unknown): string | undefined {
  if (memo == null || memo === "") return undefined;
  if (typeof memo === "string") return memo;
  if (typeof memo === "object") return JSON.stringify(memo);
  return undefined;
}

function mapText(row: TextRow): Text {
  return textSchema.parse({
    ...row,
    memo: stringifyMemo(row.memo)
  });
}

export async function countSearchTextForPatient(
  text: string,
  patientId: number
): Promise<number> {
  const pool = getMysqlPool();
  const rows = await queryRows<RowDataPacket & { value: number }>(
    pool,
    `
      SELECT COUNT(*) AS value
      FROM visit_text t
      INNER JOIN visit v ON t.visit_id = v.visit_id
      WHERE v.patient_id = ? AND t.content LIKE ?
    `,
    [patientId, `%${text}%`]
  );
  return rows[0]?.value ?? 0;
}

export async function countSearchTextGlobally(text: string): Promise<number> {
  const pool = getMysqlPool();
  const rows = await queryRows<RowDataPacket & { value: number }>(
    pool,
    `SELECT COUNT(*) AS value FROM visit_text WHERE content LIKE ?`,
    [`%${text}%`]
  );
  return rows[0]?.value ?? 0;
}

export async function searchTextForPatient(
  text: string,
  patientId: number,
  limit: number,
  offset: number
): Promise<Array<[Text, import("@/lib/models/visit").Visit]>> {
  const pool = getMysqlPool();
  const rows = await queryRows<TextRow & VisitRow>(
    pool,
    `
      SELECT
        t.text_id AS textId,
        t.visit_id AS visitId,
        t.content,
        t.memo,
        v.visit_id AS visitId,
        v.patient_id AS patientId,
        v.v_datetime AS visitedAt,
        v.shahokokuho_id AS shahokokuhoId,
        v.roujin_id AS roujinId,
        v.kouhi_1_id AS kouhi1Id,
        v.kouhi_2_id AS kouhi2Id,
        v.kouhi_3_id AS kouhi3Id,
        v.koukikourei_id AS koukikoureiId,
        v.attributes AS attributes
      FROM visit_text t
      INNER JOIN visit v ON t.visit_id = v.visit_id
      WHERE v.patient_id = ? AND t.content LIKE ?
      ORDER BY t.text_id DESC
      LIMIT ? OFFSET ?
    `,
    [patientId, `%${text}%`, limit, offset]
  );
  return rows.map((row) => [mapText(row), mapVisit(row)]);
}

export async function searchTextGlobally(
  text: string,
  limit: number,
  offset: number
): Promise<Array<[Text, import("@/lib/models/visit").Visit, import("@/lib/models/patient").Patient]>> {
  const pool = getMysqlPool();
  const rows = await queryRows<TextRow & VisitRow & PatientRow>(
    pool,
    `
      SELECT
        t.text_id AS textId,
        t.visit_id AS visitId,
        t.content,
        t.memo,
        v.visit_id AS visitId,
        v.patient_id AS patientId,
        v.v_datetime AS visitedAt,
        v.shahokokuho_id AS shahokokuhoId,
        v.roujin_id AS roujinId,
        v.kouhi_1_id AS kouhi1Id,
        v.kouhi_2_id AS kouhi2Id,
        v.kouhi_3_id AS kouhi3Id,
        v.koukikourei_id AS koukikoureiId,
        v.attributes AS attributes,
        p.patient_id AS patientId,
        p.last_name AS lastName,
        p.first_name AS firstName,
        p.last_name_yomi AS lastNameYomi,
        p.first_name_yomi AS firstNameYomi,
        p.sex,
        p.birth_day AS birthday,
        p.address,
        p.phone,
        p.memo
      FROM visit_text t
      INNER JOIN visit v ON t.visit_id = v.visit_id
      INNER JOIN patient p ON v.patient_id = p.patient_id
      WHERE t.content LIKE ?
      ORDER BY t.text_id DESC
      LIMIT ? OFFSET ?
    `,
    [`%${text}%`, limit, offset]
  );
  return rows.map((row) => [mapText(row), mapVisit(row), mapPatient(row)]);
}

export async function listPatientByOnshiName(text: string) {
  const pool = getMysqlPool();
  const rows = await queryRows<PatientRow>(
    pool,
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
      WHERE JSON_EXTRACT(memo, '$."onshi-name"') = ?
      ORDER BY last_name_yomi, first_name_yomi
    `,
    [text]
  );
  return rows.map(mapPatient);
}

export async function listPatientByBirthday(birthday: string) {
  const pool = getMysqlPool();
  const rows = await queryRows<PatientRow>(
    pool,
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
      WHERE birth_day = ?
      ORDER BY last_name_yomi, first_name_yomi
    `,
    [birthday]
  );
  return rows.map(mapPatient);
}

function isPrescText(text: Text): boolean {
  const lines = text.content.split("\n");
  if (lines.length >= 2) {
    const first = lines[0];
    const second = lines[1];
    if (first.startsWith("院外処方") && (second.startsWith("Rp)") || second.startsWith("Ｒｐ）"))) {
      return true;
    }
  }
  if (!text.memo) {
    return false;
  }
  try {
    const memo = JSON.parse(text.memo);
    if (memo && typeof memo === "object" && "kind" in memo) {
      return memo.kind === "shohou";
    }
  } catch {
    // memo is not valid JSON
  }
  return false;
}

export async function listPrescForPatient(
  patientId: number,
  limit: number,
  offset: number
): Promise<Array<[Text, import("@/lib/models/visit").Visit]>> {
  const pool = getMysqlPool();
  const rows = await queryRows<TextRow & VisitRow>(
    pool,
    `
      SELECT
        t.text_id AS textId,
        t.visit_id AS visitId,
        t.content,
        t.memo,
        v.visit_id AS visitId,
        v.patient_id AS patientId,
        v.v_datetime AS visitedAt,
        v.shahokokuho_id AS shahokokuhoId,
        v.roujin_id AS roujinId,
        v.kouhi_1_id AS kouhi1Id,
        v.kouhi_2_id AS kouhi2Id,
        v.kouhi_3_id AS kouhi3Id,
        v.koukikourei_id AS koukikoureiId,
        v.attributes AS attributes
      FROM visit_text t
      INNER JOIN visit v ON t.visit_id = v.visit_id
      WHERE v.patient_id = ?
        AND (
          t.content LIKE '%院外処方%'
          OR JSON_UNQUOTE(JSON_EXTRACT(t.memo, '$.kind')) = 'shohou'
        )
      ORDER BY t.text_id DESC
      LIMIT ? OFFSET ?
    `,
    [patientId, limit, offset]
  );
  return rows
    .map((row) => [mapText(row), mapVisit(row)] as [Text, import("@/lib/models/visit").Visit])
    .filter(([text]) => isPrescText(text));
}

interface ChargeRow extends RowDataPacket {
  visitId: number;
  charge: number;
}

function mapCharge(row: ChargeRow): Charge {
  return chargeSchema.parse(row);
}

interface PaymentRow extends RowDataPacket {
  visitId: number;
  amount: number;
  paytime: string;
}

function mapPayment(row: PaymentRow): Payment {
  return paymentSchema.parse(row);
}

export async function enterChargeValue(
  visitId: number,
  chargeValue: number,
  conn: PoolConnection
): Promise<Broadcasting<Charge>> {
  const broadcasts: PendingBroadcast[] = [];
  // Idempotent upsert. Network delivery is at-least-once: the browser retries
  // requests on a reset connection (keep-alive/navigation churn), so this
  // write can arrive twice. Upserting makes the duplicate harmless instead of
  // hitting the visit_id primary key and failing the whole request.
  await conn.query<ResultSetHeader>(
    `INSERT INTO visit_charge (visit_id, charge) VALUES (?, ?)
       ON DUPLICATE KEY UPDATE charge = VALUES(charge)`,
    [visitId, chargeValue]
  );
  const rows = await queryRows<ChargeRow>(
    conn,
    `SELECT visit_id AS visitId, charge FROM visit_charge WHERE visit_id = ? LIMIT 1`,
    [visitId]
  );
  if (rows.length === 0) {
    throw new NotFoundError(`Charge for visit ${visitId} not found`);
  }
  const charge = mapCharge(rows[0]);
  const appEventId = await insertAppEvent(conn, "charge", "created", charge);
  broadcasts.push({ appEventId, model: "charge", kind: "created", data: charge });
  return { value: charge, broadcasts };
}

export async function updateChargeValue(
  visitId: number,
  chargeValue: number,
  conn: PoolConnection
): Promise<Broadcasting<void>> {
  const broadcasts: PendingBroadcast[] = [];
  const cur = await queryRows<ChargeRow>(
    conn,
    `SELECT visit_id AS visitId, charge FROM visit_charge WHERE visit_id = ? LIMIT 1`,
    [visitId]
  );
  if (cur.length === 0) {
    await conn.query<ResultSetHeader>(
      `INSERT INTO visit_charge (visit_id, charge) VALUES (?, ?)`,
      [visitId, chargeValue]
    );
    const data = { visitId, charge: chargeValue };
    const appEventId = await insertAppEvent(conn, "charge", "created", data);
    broadcasts.push({ appEventId, model: "charge", kind: "created", data });
  } else {
    await conn.query<ResultSetHeader>(
      `UPDATE visit_charge SET charge = ? WHERE visit_id = ?`,
      [chargeValue, visitId]
    );
    const data = { visitId, charge: chargeValue };
    const appEventId = await insertAppEvent(conn, "charge", "updated", data);
    broadcasts.push({ appEventId, model: "charge", kind: "updated", data });
  }
  return { value: undefined, broadcasts };
}

export async function finishCashier(
  payment: Payment,
  conn: PoolConnection
): Promise<Broadcasting<void>> {
  // Mirrors the legacy myclinic-go-server /api/finish-cashier handler
  // (handlers.go:1092-1127): collect payment.created and wqueue.deleted
  // app events inside a single transaction, then broadcast them after the
  // transaction commits.
  const broadcasts: PendingBroadcast[] = [];
  await conn.query<ResultSetHeader>(
    `INSERT INTO visit_payment (visit_id, amount, paytime) VALUES (?, ?, ?)` ,
    [payment.visitId, payment.amount, payment.paytime]
  );
  const paymentAppEventId = await insertAppEvent(conn, "payment", "created", payment);
  broadcasts.push({
    appEventId: paymentAppEventId,
    model: "payment",
    kind: "created",
    data: payment,
  });
  const wqueueRows = await queryRows<RowDataPacket & { visitId: number; waitState: number }>(
    conn,
    `SELECT visit_id AS visitId, wait_state AS waitState FROM wqueue WHERE visit_id = ?`,
    [payment.visitId]
  );
  if (wqueueRows.length > 0) {
    const wqueueAppEventId = await insertAppEvent(conn, "wqueue", "deleted", wqueueRows[0]);
    broadcasts.push({
      appEventId: wqueueAppEventId,
      model: "wqueue",
      kind: "deleted",
      data: wqueueRows[0],
    });
  }
  await conn.query<ResultSetHeader>(`DELETE FROM wqueue WHERE visit_id = ?`, [payment.visitId]);
  return { value: undefined, broadcasts };
}

export async function setGazouLabel(
  label: GazouLabel,
  conn: PoolConnection
): Promise<Broadcasting<void>> {
  const broadcasts: PendingBroadcast[] = [];
  const parsed = gazouLabelSchema.parse(label);
  await conn.query<ResultSetHeader>(
    `
      INSERT INTO visit_gazou_label (visit_conduct_id, label)
      VALUES (?, ?)
      ON DUPLICATE KEY UPDATE label = VALUES(label)
    `,
    [parsed.conductId, parsed.label]
  );
  const appEventId = await insertAppEvent(conn, "gazouLabel", "created", parsed);
  broadcasts.push({ appEventId, model: "gazouLabel", kind: "created", data: parsed });
  return { value: undefined, broadcasts };
}

export async function batchEnterShinryou(
  visitId: number,
  shinryoucodes: number[],
  conn: PoolConnection
): Promise<Broadcasting<number[]>> {
  const broadcasts: PendingBroadcast[] = [];
  const result: number[] = [];
  for (const code of shinryoucodes) {
    const [insertResult] = await conn.query<ResultSetHeader>(
      `INSERT INTO visit_shinryou (visit_id, shinryoucode, memo) VALUES (?, ?, NULL)`,
      [visitId, code]
    );
    const shinryouId = Number(insertResult.insertId);
    result.push(shinryouId);
    const data = { shinryouId, visitId, shinryoucode: code, memo: undefined };
    const appEventId = await insertAppEvent(conn, "shinryou", "created", data);
    broadcasts.push({ appEventId, model: "shinryou", kind: "created", data });
  }
  return { value: result, broadcasts };
}

async function createConduct(
  conn: PoolConnection,
  arg: CreateConductRequest,
  broadcasts: PendingBroadcast[]
): Promise<number> {
  const [insertConduct] = await conn.query<ResultSetHeader>(
    `INSERT INTO visit_conduct (visit_id, kind) VALUES (?, ?)` ,
    [arg.visitId, arg.kind]
  );
  const conductId = Number(insertConduct.insertId);
  const conductData = {
    conductId,
    visitId: arg.visitId,
    kindStore: arg.kind
  };
  const conductAppEventId = await insertAppEvent(conn, "conduct", "created", conductData);
  broadcasts.push({
    appEventId: conductAppEventId,
    model: "conduct",
    kind: "created",
    data: conductData
  });

  if (arg.labelOption != null) {
    await conn.query<ResultSetHeader>(
      `INSERT INTO visit_gazou_label (visit_conduct_id, label) VALUES (?, ?)`,
      [conductId, arg.labelOption]
    );
    const labelData = {
      conductId,
      label: arg.labelOption
    };
    const labelAppEventId = await insertAppEvent(conn, "gazouLabel", "created", labelData);
    broadcasts.push({
      appEventId: labelAppEventId,
      model: "gazouLabel",
      kind: "created",
      data: labelData
    });
  }

  for (const item of arg.shinryouList) {
    const [csResult] = await conn.query<ResultSetHeader>(
      `
        INSERT INTO visit_conduct_shinryou (visit_conduct_id, shinryoucode, memo)
        VALUES (?, ?, ?)
      `,
      [conductId, item.shinryoucode, item.memo ? JSON.stringify(item.memo) : null]
    );
    const csData = {
      conductShinryouId: Number(csResult.insertId),
      conductId,
      shinryoucode: item.shinryoucode,
      memo: item.memo
    };
    const csAppEventId = await insertAppEvent(conn, "conductShinryou", "created", csData);
    broadcasts.push({
      appEventId: csAppEventId,
      model: "conductShinryou",
      kind: "created",
      data: csData
    });
  }
  for (const item of arg.drugs) {
    const [cdResult] = await conn.query<ResultSetHeader>(
      `
        INSERT INTO visit_conduct_drug (visit_conduct_id, iyakuhincode, amount)
        VALUES (?, ?, ?)
      `,
      [conductId, item.iyakuhincode, item.amount]
    );
    const cdData = {
      conductDrugId: Number(cdResult.insertId),
      conductId,
      iyakuhincode: item.iyakuhincode,
      amount: item.amount
    };
    const cdAppEventId = await insertAppEvent(conn, "conductDrug", "created", cdData);
    broadcasts.push({
      appEventId: cdAppEventId,
      model: "conductDrug",
      kind: "created",
      data: cdData
    });
  }
  for (const item of arg.kizaiList) {
    const [ckResult] = await conn.query<ResultSetHeader>(
      `
        INSERT INTO visit_conduct_kizai (visit_conduct_id, kizaicode, amount)
        VALUES (?, ?, ?)
      `,
      [conductId, item.kizaicode, item.amount]
    );
    const ckData = {
      conductKizaiId: Number(ckResult.insertId),
      conductId,
      kizaicode: item.kizaicode,
      amount: item.amount
    };
    const ckAppEventId = await insertAppEvent(conn, "conductKizai", "created", ckData);
    broadcasts.push({
      appEventId: ckAppEventId,
      model: "conductKizai",
      kind: "created",
      data: ckData
    });
  }
  return conductId;
}

export async function batchEnterShinryouConduct(
  req: CreateShinryouConductRequest,
  conn: PoolConnection
): Promise<Broadcasting<[number[], number[]]>> {
  const parsed = createShinryouConductRequestSchema.parse(req);
  const broadcasts: PendingBroadcast[] = [];
  const shinryouIds: number[] = [];
  const conductIds: number[] = [];
  for (const shinryou of parsed.shinryouList) {
    const [insertShinryou] = await conn.query<ResultSetHeader>(
      `INSERT INTO visit_shinryou (visit_id, shinryoucode, memo) VALUES (?, ?, ?)`,
      [shinryou.visitId, shinryou.shinryoucode, shinryou.memo ? JSON.stringify(shinryou.memo) : null]
    );
    const shinryouId = Number(insertShinryou.insertId);
    shinryouIds.push(shinryouId);
    const data = {
      shinryouId,
      visitId: shinryou.visitId,
      shinryoucode: shinryou.shinryoucode,
      memo: shinryou.memo
    };
    const appEventId = await insertAppEvent(conn, "shinryou", "created", data);
    broadcasts.push({ appEventId, model: "shinryou", kind: "created", data });
  }
  for (const conduct of parsed.conducts) {
    const conductId = await createConduct(conn, conduct, broadcasts);
    conductIds.push(conductId);
  }
  return { value: [shinryouIds, conductIds], broadcasts };
}

export async function batchEnterOrUpdateHoken(
  arg: {
    shahokokuhoList: Shahokokuho[];
    koukikoureiList: Koukikourei[];
  },
  conn: PoolConnection
): Promise<Broadcasting<[Shahokokuho[], Koukikourei[]]>> {
  const broadcasts: PendingBroadcast[] = [];
  const shahoResult: Shahokokuho[] = [];
  const koukiResult: Koukikourei[] = [];

  for (const shaho of arg.shahokokuhoList) {
    const parsed = shahokokuhoSchema.parse(shaho);
    if (parsed.shahokokuhoId === 0) {
      const r = await enterShahokokuho(parsed, conn);
      shahoResult.push(r.value);
      broadcasts.push(...r.broadcasts);
    } else {
      const r = await updateShahokokuho(parsed, conn);
      broadcasts.push(...r.broadcasts);
      shahoResult.push(await getShahokokuho(parsed.shahokokuhoId, conn));
    }
  }

  for (const kouki of arg.koukikoureiList) {
    const parsed = koukikoureiSchema.parse(kouki);
    if (parsed.koukikoureiId === 0) {
      const r = await enterKoukikourei(parsed, conn);
      koukiResult.push(r.value);
      broadcasts.push(...r.broadcasts);
    } else {
      const r = await updateKoukikourei(parsed, conn);
      broadcasts.push(...r.broadcasts);
      koukiResult.push(await getKoukikourei(parsed.koukikoureiId, conn));
    }
  }

  return { value: [shahoResult, koukiResult], broadcasts };
}

async function countRoujinUsage(roujinId: number): Promise<number> {
  const pool = getMysqlPool();
  const rows = await queryRows<RowDataPacket & { value: number }>(
    pool,
    `SELECT COUNT(*) AS value FROM visit WHERE roujin_id = ?`,
    [roujinId]
  );
  return rows[0]?.value ?? 0;
}

export async function batchCountHokenUsage(
  shahokokuhoIds: number[],
  koukikoureiIds: number[],
  roujinIds: number[],
  kouhiIds: number[]
): Promise<[Record<number, number>, Record<number, number>, Record<number, number>, Record<number, number>]> {
  const shahoMap: Record<number, number> = {};
  for (const id of shahokokuhoIds) {
    shahoMap[id] = await countShahokokuhoUsage(id);
  }
  const koukiMap: Record<number, number> = {};
  for (const id of koukikoureiIds) {
    koukiMap[id] = await countKoukikoureiUsage(id);
  }
  const roujinMap: Record<number, number> = {};
  for (const id of roujinIds) {
    roujinMap[id] = await countRoujinUsage(id);
  }
  const kouhiMap: Record<number, number> = {};
  for (const id of kouhiIds) {
    kouhiMap[id] = await countKouhiUsage(id);
  }
  return [shahoMap, koukiMap, roujinMap, kouhiMap];
}

export async function batchGetChargePayment(
  visitIds: number[]
): Promise<Array<[number, Charge | null, Payment | null]>> {
  const pool = getMysqlPool();
  const result: Array<[number, Charge | null, Payment | null]> = [];
  for (const visitId of visitIds) {
    const chargeRows = await queryRows<ChargeRow>(
      pool,
      `SELECT visit_id AS visitId, charge FROM visit_charge WHERE visit_id = ? LIMIT 1`,
      [visitId]
    );
    const paymentRows = await queryRows<PaymentRow>(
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
    result.push([
      visitId,
      chargeRows.length > 0 ? mapCharge(chargeRows[0]) : null,
      paymentRows.length > 0 ? mapPayment(paymentRows[0]) : null
    ]);
  }
  return result;
}

interface PrescExampleRow extends RowDataPacket {
  prescExampleId: number;
  iyakuhincode: number;
  masterValidFrom: string;
  amount: string;
  usageText: string;
  days: number;
  category: number;
  comment: string;
  masterIyakuhincode: number;
  masterYakkacode: string;
  masterName: string;
  masterYomi: string;
  masterUnit: string;
  masterYakkaStore: string;
  masterMadoku: string;
  masterKouhatsu: string;
  masterZaikei: string;
  masterValidFrom2: string;
  masterValidUpto: string;
  masterSenteiRyouyouKubun: number;
  masterIppanmei: string;
  masterIppanmeicode: string;
  masterChoukiShuusaihinKanren: number;
  masterIppanmeiShohouKasanKubun: number;
}

export async function searchPrescExampleFull(
  text: string
): Promise<Array<[PrescExample, unknown]>> {
  const pool = getMysqlPool();
  const rows = await queryRows<PrescExampleRow>(
    pool,
    `
      SELECT
        e.presc_example_id AS prescExampleId,
        e.m_iyakuhincode AS iyakuhincode,
        e.m_master_valid_from AS masterValidFrom,
        e.m_amount AS amount,
        e.m_usage AS usageText,
        e.m_days AS days,
        e.m_category AS category,
        e.m_comment AS comment,
        m.iyakuhincode AS masterIyakuhincode,
        m.yakkacode AS masterYakkacode,
        m.name AS masterName,
        m.yomi AS masterYomi,
        m.unit AS masterUnit,
        m.yakka AS masterYakkaStore,
        m.madoku AS masterMadoku,
        m.kouhatsu AS masterKouhatsu,
        m.zaikei AS masterZaikei,
        m.valid_from AS masterValidFrom2,
        m.valid_upto AS masterValidUpto,
        m.sentei_ryouyou_kubun AS masterSenteiRyouyouKubun,
        m.ippanmei AS masterIppanmei,
        m.ippanmeicode AS masterIppanmeicode,
        m.chouki_shuusaihin_kanren AS masterChoukiShuusaihinKanren,
        m.ippanmei_shohou_kasan_kubun AS masterIppanmeiShohouKasanKubun
      FROM presc_example e
      INNER JOIN iyakuhin_master_arch m
        ON e.m_iyakuhincode = m.iyakuhincode
       AND e.m_master_valid_from = m.valid_from
      WHERE m.name LIKE ?
      ORDER BY e.presc_example_id DESC
    `,
    [`%${text}%`]
  );

  return rows.map((row) => [
    prescExampleSchema.parse({
      prescExampleId: row.prescExampleId,
      iyakuhincode: row.iyakuhincode,
      masterValidFrom: row.masterValidFrom,
      amount: row.amount,
      usage: row.usageText,
      days: row.days,
      category: row.category,
      comment: row.comment
    }),
    iyakuhinMasterSchema.parse({
      iyakuhincode: row.masterIyakuhincode,
      yakkacode: row.masterYakkacode,
      name: row.masterName,
      yomi: row.masterYomi,
      unit: row.masterUnit,
      yakkaStore: row.masterYakkaStore,
      madoku: row.masterMadoku,
      kouhatsu: row.masterKouhatsu,
      zaikei: row.masterZaikei,
      validFrom: row.masterValidFrom2,
      validUpto: row.masterValidUpto,
      senteiRyouyouKubun: row.masterSenteiRyouyouKubun,
      ippanmei: row.masterIppanmei,
      ippanmeicode: row.masterIppanmeicode,
      choukiShuusaihinKanren: row.masterChoukiShuusaihinKanren,
      ippanmeiShohouKasanKubun: row.masterIppanmeiShohouKasanKubun
    })
  ]);
}

export async function listMishuuForPatient(
  patientId: number,
  nVisits: number
): Promise<Array<[import("@/lib/models/visit").Visit, Charge]>> {
  const pool = getMysqlPool();
  const visits = await queryRows<VisitRow>(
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
    `,
    [patientId, nVisits]
  );
  const result: Array<[import("@/lib/models/visit").Visit, Charge]> = [];
  for (const row of visits) {
    const chargeRows = await queryRows<ChargeRow>(
      pool,
      `SELECT visit_id AS visitId, charge FROM visit_charge WHERE visit_id = ? LIMIT 1`,
      [row.visitId]
    );
    const paymentRows = await queryRows<PaymentRow>(
      pool,
      `
        SELECT visit_id AS visitId, amount, paytime
        FROM visit_payment
        WHERE visit_id = ?
        ORDER BY paytime DESC
        LIMIT 1
      `,
      [row.visitId]
    );
    if (chargeRows.length === 0 || paymentRows.length === 0) {
      continue;
    }
    if (paymentRows[0].amount === 0 && chargeRows[0].charge !== 0) {
      result.push([mapVisit(row), mapCharge(chargeRows[0])]);
    }
  }
  return result;
}

export async function listTodaysHotline(): Promise<
  Array<{ appEventId: number; createdAt: string; model: string; kind: string; data: string }>
> {
  const today = DateWrapper.today().asSqlDate();
  const pool = getMysqlPool();
  const rows = await queryRows<
    RowDataPacket & {
      appEventId: number;
      createdAt: string;
      model: string;
      kind: string;
      data: string;
    }
  >(
    pool,
    `
      SELECT
        app_event_id AS appEventId,
        created_at AS createdAt,
        model,
        kind,
        data
      FROM app_event
      WHERE model = 'hotline' AND DATE(created_at) = DATE(?)
      ORDER BY app_event_id
    `,
    [today]
  );
  return rows.map((row) => ({
    appEventId: row.appEventId,
    createdAt: row.createdAt,
    model: row.model,
    kind: row.kind,
    data: typeof row.data === "string" ? row.data : JSON.stringify(row.data),
  }));
}

export async function postHotline(hotline: {
  message: string;
  sender: string;
  recipient: string;
}): Promise<void> {
  const pool = getMysqlPool();
  const [result] = await pool.query<ResultSetHeader>(
    `
      INSERT INTO app_event (created_at, model, kind, data)
      VALUES (NOW(), 'hotline', 'created', ?)
    `,
    [JSON.stringify(hotline)]
  );
  const appEventId = Number(result.insertId);
  eventBroadcaster.broadcast({
    format: "appevent",
    data: {
      appEventId,
      model: "hotline",
      kind: "created",
      data: JSON.stringify(hotline),
    },
  });
}

export async function hotlineBeep(recipient: string): Promise<void> {
  eventBroadcaster.broadcast({
    format: "hotline-beep",
    data: { recipient },
  });
  forwardHotlineBeepToLegacy(recipient).catch((e) => {
    console.error("Failed to forward hotline-beep:", e);
  });
}
