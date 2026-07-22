import type {
  Pool,
  PoolConnection,
  ResultSetHeader,
  RowDataPacket
} from "mysql2/promise";

import { getMysqlPool, queryRows, type Queryable } from "@/lib/server/database";
import { insertAppEvent } from "@/lib/app-event/insert-app-event";
import type { Broadcasting, PendingBroadcast } from "@/lib/server/event-broadcaster";
import { byoumeiMasterSchema, type ByoumeiMaster } from "@/lib/models/byoumei-master";
import { conductDrugSchema, type ConductDrug } from "@/lib/models/conduct-drug";
import { conductDrugExSchema, type ConductDrugEx } from "@/lib/models/conduct-drug-ex";
import { conductExSchema, type ConductEx } from "@/lib/models/conduct-ex";
import {
  CONDUCT_KIND_CODE_GAZOU,
  CONDUCT_KIND_CODE_HIKA_CHUUSHA,
  CONDUCT_KIND_CODE_JOUMYAKU_CHUUSHA,
  CONDUCT_KIND_CODE_OTHER_CHUUSHA,
  CONDUCT_KIND_GAZOU,
  CONDUCT_KIND_HIKA_CHUUSHA,
  CONDUCT_KIND_JOUMYAKU_CHUUSHA,
  CONDUCT_KIND_OTHER_CHUUSHA
} from "@/lib/models/conduct-kind";
import { conductKizaiSchema, type ConductKizai } from "@/lib/models/conduct-kizai";
import { conductKizaiExSchema, type ConductKizaiEx } from "@/lib/models/conduct-kizai-ex";
import { conductShinryouSchema, type ConductShinryou } from "@/lib/models/conduct-shinryou";
import { conductShinryouExSchema, type ConductShinryouEx } from "@/lib/models/conduct-shinryou-ex";
import { conductSchema, type Conduct } from "@/lib/models/conduct";
import { diseaseAdjSchema, type DiseaseAdj } from "@/lib/models/disease-adj";
import { diseaseDataSchema, type DiseaseData } from "@/lib/models/disease-data";
import { diseaseEnterDataSchema, type DiseaseEnterData } from "@/lib/models/disease-enter-data";
import { diseaseSchema, type Disease } from "@/lib/models/disease";
import { iyakuhinMasterSchema } from "@/lib/models/iyakuhin-master";
import { kizaiMasterSchema } from "@/lib/models/kizai-master";
import { shinryouSchema, type Shinryou } from "@/lib/models/shinryou";
import { shinryouExSchema, type ShinryouEx } from "@/lib/models/shinryou-ex";
import { shinryouMasterSchema } from "@/lib/models/shinryou-master";
import { shuushokugoMasterSchema, type ShuushokugoMaster } from "@/lib/models/shuushokugo-master";
import { normalizeJsonMemo } from "@/lib/server/model-mappers";
import { NotFoundError } from "@/lib/server/patient-service";

export class ClinicalOperationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "ClinicalOperationError";
  }
}

function conductKindFromCode(kindStore: number) {
  switch (kindStore) {
    case CONDUCT_KIND_CODE_HIKA_CHUUSHA:
      return CONDUCT_KIND_HIKA_CHUUSHA;
    case CONDUCT_KIND_CODE_JOUMYAKU_CHUUSHA:
      return CONDUCT_KIND_JOUMYAKU_CHUUSHA;
    case CONDUCT_KIND_CODE_OTHER_CHUUSHA:
      return CONDUCT_KIND_OTHER_CHUUSHA;
    case CONDUCT_KIND_CODE_GAZOU:
      return CONDUCT_KIND_GAZOU;
    default:
      throw new ClinicalOperationError(`invalid conduct kind: ${kindStore}`);
  }
}

interface ShinryouRow extends RowDataPacket {
  shinryouId: number;
  visitId: number;
  shinryoucode: number;
  memo: string | null;
}

function mapShinryou(row: ShinryouRow): Shinryou {
  return shinryouSchema.parse({
    ...row,
    memo: normalizeJsonMemo(row.memo)
  });
}

export async function listShinryouForVisit(visitId: number): Promise<Shinryou[]> {
  const pool = getMysqlPool();
  const rows = await queryRows<ShinryouRow>(
    pool,
    `
      SELECT
        shinryou_id AS shinryouId,
        visit_id AS visitId,
        shinryoucode,
        memo
      FROM visit_shinryou
      WHERE visit_id = ?
      ORDER BY shinryou_id
    `,
    [visitId]
  );
  return rows.map(mapShinryou);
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

function mapShinryouEx(row: ShinryouExRow): ShinryouEx {
  return shinryouExSchema.parse({
    shinryouId: row.shinryouId,
    visitId: row.visitId,
    shinryoucode: row.shinryoucode,
    memo: normalizeJsonMemo(row.memo),
    master: shinryouMasterSchema.parse({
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
    })
  });
}

export async function getShinryouEx(shinryouId: number): Promise<ShinryouEx> {
  const pool = getMysqlPool();
  const rows = await queryRows<ShinryouExRow>(
    pool,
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
      INNER JOIN shinryoukoui_master_arch m ON s.shinryoucode = m.shinryoucode
      WHERE
        s.shinryou_id = ? AND
        m.valid_from <= DATE(v.v_datetime) AND
        (m.valid_upto = '0000-00-00' OR DATE(v.v_datetime) <= m.valid_upto)
      LIMIT 1
    `,
    [shinryouId]
  );
  if (rows.length === 0) {
    throw new NotFoundError(`Shinryou ${shinryouId} not found`);
  }
  return mapShinryouEx(rows[0]);
}

export async function updateShinryou(
  shinryou: Shinryou,
  conn: PoolConnection
): Promise<Broadcasting<Shinryou>> {
  const broadcasts: PendingBroadcast[] = [];
  const [res] = await conn.query<ResultSetHeader>(
    `
      UPDATE visit_shinryou
      SET visit_id = ?, shinryoucode = ?, memo = ?
      WHERE shinryou_id = ?
    `,
    [
      shinryou.visitId,
      shinryou.shinryoucode,
      shinryou.memo ? JSON.stringify(shinryou.memo) : null,
      shinryou.shinryouId
    ]
  );
  if (res.affectedRows === 0) {
    throw new NotFoundError(`Shinryou ${shinryou.shinryouId} not found`);
  }
  const rows = await queryRows<ShinryouRow>(
    conn,
    `
      SELECT
        shinryou_id AS shinryouId,
        visit_id AS visitId,
        shinryoucode,
        memo
      FROM visit_shinryou
      WHERE shinryou_id = ?
    `,
    [shinryou.shinryouId]
  );
  const updated = mapShinryou(rows[0]);
  const appEventId = await insertAppEvent(conn, "shinryou", "updated", updated);
  broadcasts.push({ appEventId, model: "shinryou", kind: "updated", data: updated });
  return { value: updated, broadcasts };
}

export async function deleteShinryou(
  shinryouId: number,
  conn: PoolConnection
): Promise<Broadcasting<void>> {
  const broadcasts: PendingBroadcast[] = [];
  const rows = await queryRows<ShinryouRow>(
    conn,
    `SELECT shinryou_id AS shinryouId, visit_id AS visitId, shinryoucode, memo FROM visit_shinryou WHERE shinryou_id = ?`,
    [shinryouId]
  );
  if (rows.length === 0) {
    throw new NotFoundError(`Shinryou ${shinryouId} not found`);
  }
  const shinryou = mapShinryou(rows[0]);
  await conn.query<ResultSetHeader>(
    `DELETE FROM visit_shinryou WHERE shinryou_id = ?`,
    [shinryouId]
  );
  const appEventId = await insertAppEvent(conn, "shinryou", "deleted", shinryou);
  broadcasts.push({ appEventId, model: "shinryou", kind: "deleted", data: shinryou });
  return { value: undefined, broadcasts };
}

interface ConductRow extends RowDataPacket {
  conductId: number;
  visitId: number;
  kindStore: number;
}

function mapConduct(row: ConductRow): Conduct {
  return conductSchema.parse(row);
}

export async function getConduct(conductId: number): Promise<Conduct> {
  const pool = getMysqlPool();
  const rows = await queryRows<ConductRow>(
    pool,
    `
      SELECT
        id AS conductId,
        visit_id AS visitId,
        kind AS kindStore
      FROM visit_conduct
      WHERE id = ?
      LIMIT 1
    `,
    [conductId]
  );
  if (rows.length === 0) {
    throw new NotFoundError(`Conduct ${conductId} not found`);
  }
  return mapConduct(rows[0]);
}

export async function findConduct(conductId: number): Promise<Conduct | null> {
  const pool = getMysqlPool();
  const rows = await queryRows<ConductRow>(
    pool,
    `
      SELECT
        id AS conductId,
        visit_id AS visitId,
        kind AS kindStore
      FROM visit_conduct
      WHERE id = ?
      LIMIT 1
    `,
    [conductId]
  );
  return rows.length === 0 ? null : mapConduct(rows[0]);
}

export async function listConductForVisit(visitId: number): Promise<Conduct[]> {
  const pool = getMysqlPool();
  const rows = await queryRows<ConductRow>(
    pool,
    `
      SELECT
        id AS conductId,
        visit_id AS visitId,
        kind AS kindStore
      FROM visit_conduct
      WHERE visit_id = ?
      ORDER BY id
    `,
    [visitId]
  );
  return rows.map(mapConduct);
}

export async function updateConduct(
  conduct: Conduct,
  conn: PoolConnection
): Promise<Broadcasting<void>> {
  const broadcasts: PendingBroadcast[] = [];
  const [result] = await conn.query<ResultSetHeader>(
    `
      UPDATE visit_conduct
      SET visit_id = ?, kind = ?
      WHERE id = ?
    `,
    [conduct.visitId, conduct.kindStore, conduct.conductId]
  );
  if (result.affectedRows === 0) {
    throw new NotFoundError(`Conduct ${conduct.conductId} not found`);
  }
  const appEventId = await insertAppEvent(conn, "conduct", "updated", conduct);
  broadcasts.push({ appEventId, model: "conduct", kind: "updated", data: conduct });
  return { value: undefined, broadcasts };
}

interface ConductShinryouRow extends RowDataPacket {
  conductShinryouId: number;
  conductId: number;
  shinryoucode: number;
  memo: string | null;
}

function mapConductShinryou(row: ConductShinryouRow): ConductShinryou {
  return conductShinryouSchema.parse({
    ...row,
    memo: normalizeJsonMemo(row.memo)
  });
}

interface ConductDrugRow extends RowDataPacket {
  conductDrugId: number;
  conductId: number;
  iyakuhincode: number;
  amount: number;
}

function mapConductDrug(row: ConductDrugRow): ConductDrug {
  return conductDrugSchema.parse(row);
}

interface ConductKizaiRow extends RowDataPacket {
  conductKizaiId: number;
  conductId: number;
  kizaicode: number;
  amount: number;
}

function mapConductKizai(row: ConductKizaiRow): ConductKizai {
  return conductKizaiSchema.parse(row);
}

export async function enterConductShinryou(
  conductShinryou: ConductShinryou,
  conn: PoolConnection
): Promise<Broadcasting<ConductShinryou>> {
  const broadcasts: PendingBroadcast[] = [];
  const [result] = await conn.query<ResultSetHeader>(
    `
      INSERT INTO visit_conduct_shinryou (visit_conduct_id, shinryoucode, memo)
      VALUES (?, ?, ?)
    `,
    [conductShinryou.conductId, conductShinryou.shinryoucode, conductShinryou.memo ? JSON.stringify(conductShinryou.memo) : null]
  );
  const rows = await queryRows<ConductShinryouRow>(
    conn,
    `
      SELECT
        id AS conductShinryouId,
        visit_conduct_id AS conductId,
        shinryoucode,
        memo
      FROM visit_conduct_shinryou
      WHERE id = ?
    `,
    [Number(result.insertId)]
  );
  const entered = mapConductShinryou(rows[0]);
  const appEventId = await insertAppEvent(conn, "conductShinryou", "created", entered);
  broadcasts.push({ appEventId, model: "conductShinryou", kind: "created", data: entered });
  return { value: entered, broadcasts };
}

export async function updateConductShinryou(
  conductShinryou: ConductShinryou,
  conn: PoolConnection
): Promise<Broadcasting<ConductShinryou>> {
  const broadcasts: PendingBroadcast[] = [];
  const [result] = await conn.query<ResultSetHeader>(
    `
      UPDATE visit_conduct_shinryou
      SET visit_conduct_id = ?, shinryoucode = ?, memo = ?
      WHERE id = ?
    `,
    [
      conductShinryou.conductId,
      conductShinryou.shinryoucode,
      conductShinryou.memo ? JSON.stringify(conductShinryou.memo) : null,
      conductShinryou.conductShinryouId
    ]
  );
  if (result.affectedRows === 0) {
    throw new NotFoundError(
      `ConductShinryou ${conductShinryou.conductShinryouId} not found`
    );
  }
  const rows = await queryRows<ConductShinryouRow>(
    conn,
    `
      SELECT
        id AS conductShinryouId,
        visit_conduct_id AS conductId,
        shinryoucode,
        memo
      FROM visit_conduct_shinryou
      WHERE id = ?
    `,
    [conductShinryou.conductShinryouId]
  );
  const updated = mapConductShinryou(rows[0]);
  const appEventId = await insertAppEvent(conn, "conductShinryou", "updated", updated);
  broadcasts.push({ appEventId, model: "conductShinryou", kind: "updated", data: updated });
  return { value: updated, broadcasts };
}

export async function deleteConductShinryou(
  conductShinryouId: number,
  conn: PoolConnection
): Promise<Broadcasting<void>> {
  const broadcasts: PendingBroadcast[] = [];
  const rows = await queryRows<ConductShinryouRow>(
    conn,
    `SELECT id AS conductShinryouId, visit_conduct_id AS conductId, shinryoucode, memo FROM visit_conduct_shinryou WHERE id = ?`,
    [conductShinryouId]
  );
  if (rows.length === 0) {
    throw new NotFoundError(`ConductShinryou ${conductShinryouId} not found`);
  }
  const cs = mapConductShinryou(rows[0]);
  await conn.query<ResultSetHeader>(
    `DELETE FROM visit_conduct_shinryou WHERE id = ?`,
    [conductShinryouId]
  );
  const appEventId = await insertAppEvent(conn, "conductShinryou", "deleted", cs);
  broadcasts.push({ appEventId, model: "conductShinryou", kind: "deleted", data: cs });
  return { value: undefined, broadcasts };
}

export async function enterConductDrug(
  conductDrug: ConductDrug,
  conn: PoolConnection
): Promise<Broadcasting<ConductDrug>> {
  const broadcasts: PendingBroadcast[] = [];
  const [result] = await conn.query<ResultSetHeader>(
    `
      INSERT INTO visit_conduct_drug (visit_conduct_id, iyakuhincode, amount)
      VALUES (?, ?, ?)
    `,
    [conductDrug.conductId, conductDrug.iyakuhincode, conductDrug.amount]
  );
  const rows = await queryRows<ConductDrugRow>(
    conn,
    `
      SELECT
        id AS conductDrugId,
        visit_conduct_id AS conductId,
        iyakuhincode,
        amount
      FROM visit_conduct_drug
      WHERE id = ?
    `,
    [Number(result.insertId)]
  );
  const entered = mapConductDrug(rows[0]);
  const appEventId = await insertAppEvent(conn, "conductDrug", "created", entered);
  broadcasts.push({ appEventId, model: "conductDrug", kind: "created", data: entered });
  return { value: entered, broadcasts };
}

export async function deleteConductDrug(
  conductDrugId: number,
  conn: PoolConnection
): Promise<Broadcasting<void>> {
  const broadcasts: PendingBroadcast[] = [];
  const rows = await queryRows<ConductDrugRow>(
    conn,
    `SELECT id AS conductDrugId, visit_conduct_id AS conductId, iyakuhincode, amount FROM visit_conduct_drug WHERE id = ?`,
    [conductDrugId]
  );
  if (rows.length === 0) {
    throw new NotFoundError(`ConductDrug ${conductDrugId} not found`);
  }
  const cd = mapConductDrug(rows[0]);
  await conn.query<ResultSetHeader>(
    `DELETE FROM visit_conduct_drug WHERE id = ?`,
    [conductDrugId]
  );
  const appEventId = await insertAppEvent(conn, "conductDrug", "deleted", cd);
  broadcasts.push({ appEventId, model: "conductDrug", kind: "deleted", data: cd });
  return { value: undefined, broadcasts };
}

export async function enterConductKizai(
  conductKizai: ConductKizai,
  conn: PoolConnection
): Promise<Broadcasting<ConductKizai>> {
  const broadcasts: PendingBroadcast[] = [];
  const [result] = await conn.query<ResultSetHeader>(
    `
      INSERT INTO visit_conduct_kizai (visit_conduct_id, kizaicode, amount)
      VALUES (?, ?, ?)
    `,
    [conductKizai.conductId, conductKizai.kizaicode, conductKizai.amount]
  );
  const rows = await queryRows<ConductKizaiRow>(
    conn,
    `
      SELECT
        id AS conductKizaiId,
        visit_conduct_id AS conductId,
        kizaicode,
        amount
      FROM visit_conduct_kizai
      WHERE id = ?
    `,
    [Number(result.insertId)]
  );
  const entered = mapConductKizai(rows[0]);
  const appEventId = await insertAppEvent(conn, "conductKizai", "created", entered);
  broadcasts.push({ appEventId, model: "conductKizai", kind: "created", data: entered });
  return { value: entered, broadcasts };
}

export async function deleteConductKizai(
  conductKizaiId: number,
  conn: PoolConnection
): Promise<Broadcasting<void>> {
  const broadcasts: PendingBroadcast[] = [];
  const rows = await queryRows<ConductKizaiRow>(
    conn,
    `SELECT id AS conductKizaiId, visit_conduct_id AS conductId, kizaicode, amount FROM visit_conduct_kizai WHERE id = ?`,
    [conductKizaiId]
  );
  if (rows.length === 0) {
    throw new NotFoundError(`ConductKizai ${conductKizaiId} not found`);
  }
  const ck = mapConductKizai(rows[0]);
  await conn.query<ResultSetHeader>(
    `DELETE FROM visit_conduct_kizai WHERE id = ?`,
    [conductKizaiId]
  );
  const appEventId = await insertAppEvent(conn, "conductKizai", "deleted", ck);
  broadcasts.push({ appEventId, model: "conductKizai", kind: "deleted", data: ck });
  return { value: undefined, broadcasts };
}

interface ConductShinryouExRow extends RowDataPacket {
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

function mapConductShinryouEx(row: ConductShinryouExRow): ConductShinryouEx {
  return conductShinryouExSchema.parse({
    conductShinryouId: row.conductShinryouId,
    conductId: row.conductId,
    shinryoucode: row.shinryoucode,
    memo: normalizeJsonMemo(row.memo),
    master: shinryouMasterSchema.parse({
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
    })
  });
}

interface ConductDrugExRow extends RowDataPacket {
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

function mapConductDrugEx(row: ConductDrugExRow): ConductDrugEx {
  return conductDrugExSchema.parse({
    conductDrugId: row.conductDrugId,
    conductId: row.conductId,
    iyakuhincode: row.iyakuhincode,
    amount: row.amount,
    master: iyakuhinMasterSchema.parse({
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
    })
  });
}

interface ConductKizaiExRow extends RowDataPacket {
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

function mapConductKizaiEx(row: ConductKizaiExRow): ConductKizaiEx {
  return conductKizaiExSchema.parse({
    conductKizaiId: row.conductKizaiId,
    conductId: row.conductId,
    kizaicode: row.kizaicode,
    amount: row.amount,
    master: kizaiMasterSchema.parse({
      kizaicode: row.masterKizaicode,
      name: row.masterName,
      yomi: row.masterYomi,
      unit: row.masterUnit,
      kingakuStore: row.masterKingakuStore,
      validFrom: row.masterValidFrom,
      validUpto: row.masterValidUpto
    })
  });
}

export async function getConductShinryou(
  conductShinryouId: number
): Promise<ConductShinryou> {
  const pool = getMysqlPool();
  const rows = await queryRows<ConductShinryouRow>(
    pool,
    `SELECT id AS conductShinryouId, visit_conduct_id AS conductId, shinryoucode, memo FROM visit_conduct_shinryou WHERE id = ?`,
    [conductShinryouId]
  );
  if (rows.length === 0) {
    throw new NotFoundError(`ConductShinryou ${conductShinryouId} not found`);
  }
  return mapConductShinryou(rows[0]);
}

export async function getConductShinryouEx(
  conductShinryouId: number
): Promise<ConductShinryouEx> {
  const pool = getMysqlPool();
  const rows = await queryRows<ConductShinryouExRow>(
    pool,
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
      INNER JOIN shinryoukoui_master_arch m ON s.shinryoucode = m.shinryoucode
      WHERE
        s.id = ? AND
        m.valid_from <= DATE(v.v_datetime) AND
        (m.valid_upto = '0000-00-00' OR DATE(v.v_datetime) <= m.valid_upto)
      LIMIT 1
    `,
    [conductShinryouId]
  );
  if (rows.length === 0) {
    throw new NotFoundError(`ConductShinryou ${conductShinryouId} not found`);
  }
  return mapConductShinryouEx(rows[0]);
}

export async function getConductDrugEx(conductDrugId: number): Promise<ConductDrugEx> {
  const pool = getMysqlPool();
  const rows = await queryRows<ConductDrugExRow>(
    pool,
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
      INNER JOIN iyakuhin_master_arch m ON d.iyakuhincode = m.iyakuhincode
      WHERE
        d.id = ? AND
        m.valid_from <= DATE(v.v_datetime) AND
        (m.valid_upto = '0000-00-00' OR DATE(v.v_datetime) <= m.valid_upto)
      LIMIT 1
    `,
    [conductDrugId]
  );
  if (rows.length === 0) {
    throw new NotFoundError(`ConductDrug ${conductDrugId} not found`);
  }
  return mapConductDrugEx(rows[0]);
}

export async function getConductKizaiEx(
  conductKizaiId: number
): Promise<ConductKizaiEx> {
  const pool = getMysqlPool();
  const rows = await queryRows<ConductKizaiExRow>(
    pool,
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
      INNER JOIN tokuteikizai_master_arch m ON k.kizaicode = m.kizaicode
      WHERE
        k.id = ? AND
        m.valid_from <= DATE(v.v_datetime) AND
        (m.valid_upto = '0000-00-00' OR DATE(v.v_datetime) <= m.valid_upto)
      LIMIT 1
    `,
    [conductKizaiId]
  );
  if (rows.length === 0) {
    throw new NotFoundError(`ConductKizai ${conductKizaiId} not found`);
  }
  return mapConductKizaiEx(rows[0]);
}

async function listConductShinryouExForConduct(
  conductId: number,
  db: Queryable
): Promise<ConductShinryouEx[]> {
  const ids = await queryRows<RowDataPacket & { id: number }>(
    db,
    `SELECT id FROM visit_conduct_shinryou WHERE visit_conduct_id = ? ORDER BY id`,
    [conductId]
  );
  const result: ConductShinryouEx[] = [];
  for (const id of ids) {
    const rows = await queryRows<ConductShinryouExRow>(
      db,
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
        INNER JOIN shinryoukoui_master_arch m ON s.shinryoucode = m.shinryoucode
        WHERE
          s.id = ? AND
          m.valid_from <= DATE(v.v_datetime) AND
          (m.valid_upto = '0000-00-00' OR DATE(v.v_datetime) <= m.valid_upto)
      `,
      [id.id]
    );
    if (rows.length > 0) {
      result.push(mapConductShinryouEx(rows[0]));
    }
  }
  return result;
}

async function listConductDrugExForConduct(
  conductId: number,
  db: Queryable
): Promise<ConductDrugEx[]> {
  const ids = await queryRows<RowDataPacket & { id: number }>(
    db,
    `SELECT id FROM visit_conduct_drug WHERE visit_conduct_id = ? ORDER BY id`,
    [conductId]
  );
  const result: ConductDrugEx[] = [];
  for (const id of ids) {
    const rows = await queryRows<ConductDrugExRow>(
      db,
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
        INNER JOIN iyakuhin_master_arch m ON d.iyakuhincode = m.iyakuhincode
        WHERE
          d.id = ? AND
          m.valid_from <= DATE(v.v_datetime) AND
          (m.valid_upto = '0000-00-00' OR DATE(v.v_datetime) <= m.valid_upto)
      `,
      [id.id]
    );
    if (rows.length > 0) {
      result.push(mapConductDrugEx(rows[0]));
    }
  }
  return result;
}

async function listConductKizaiExForConduct(
  conductId: number,
  db: Queryable
): Promise<ConductKizaiEx[]> {
  const ids = await queryRows<RowDataPacket & { id: number }>(
    db,
    `SELECT id FROM visit_conduct_kizai WHERE visit_conduct_id = ? ORDER BY id`,
    [conductId]
  );
  const result: ConductKizaiEx[] = [];
  for (const id of ids) {
    const rows = await queryRows<ConductKizaiExRow>(
      db,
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
        INNER JOIN tokuteikizai_master_arch m ON k.kizaicode = m.kizaicode
        WHERE
          k.id = ? AND
          m.valid_from <= DATE(v.v_datetime) AND
          (m.valid_upto = '0000-00-00' OR DATE(v.v_datetime) <= m.valid_upto)
      `,
      [id.id]
    );
    if (rows.length > 0) {
      result.push(mapConductKizaiEx(rows[0]));
    }
  }
  return result;
}

export async function getConductEx(conductId: number): Promise<ConductEx> {
  const pool = getMysqlPool();
  const conduct = await getConduct(conductId);
  const gazouRows = await queryRows<RowDataPacket & { label: string }>(
    pool,
    `SELECT label FROM visit_gazou_label WHERE visit_conduct_id = ? LIMIT 1`,
    [conductId]
  );
  const [shinryouList, drugs, kizaiList] = await Promise.all([
    listConductShinryouExForConduct(conductId, pool),
    listConductDrugExForConduct(conductId, pool),
    listConductKizaiExForConduct(conductId, pool)
  ]);

  return conductExSchema.parse({
    conductId: conduct.conductId,
    visitId: conduct.visitId,
    kind: conductKindFromCode(conduct.kindStore),
    gazouLabel: gazouRows[0]?.label,
    shinryouList,
    drugs,
    kizaiList
  });
}

export async function deleteConductEx(
  conductId: number,
  conn: PoolConnection
): Promise<Broadcasting<void>> {
  const broadcasts: PendingBroadcast[] = [];
  const conductRows = await queryRows<ConductRow>(
    conn,
    `SELECT id AS conductId, visit_id AS visitId, kind AS kindStore FROM visit_conduct WHERE id = ?`,
    [conductId]
  );
  if (conductRows.length === 0) {
    throw new NotFoundError(`Conduct ${conductId} not found`);
  }
  const conduct = mapConduct(conductRows[0]);
  const gazouRows = await queryRows<RowDataPacket & { conductId: number; label: string }>(
    conn,
    `SELECT visit_conduct_id AS conductId, label FROM visit_gazou_label WHERE visit_conduct_id = ?`,
    [conductId]
  );
  const csRows = await queryRows<ConductShinryouRow>(
    conn,
    `SELECT id AS conductShinryouId, visit_conduct_id AS conductId, shinryoucode, memo FROM visit_conduct_shinryou WHERE visit_conduct_id = ?`,
    [conductId]
  );
  const cdRows = await queryRows<ConductDrugRow>(
    conn,
    `SELECT id AS conductDrugId, visit_conduct_id AS conductId, iyakuhincode, amount FROM visit_conduct_drug WHERE visit_conduct_id = ?`,
    [conductId]
  );
  const ckRows = await queryRows<ConductKizaiRow>(
    conn,
    `SELECT id AS conductKizaiId, visit_conduct_id AS conductId, kizaicode, amount FROM visit_conduct_kizai WHERE visit_conduct_id = ?`,
    [conductId]
  );

  await conn.query(`DELETE FROM visit_gazou_label WHERE visit_conduct_id = ?`, [conductId]);
  for (const row of gazouRows) {
    const data = { conductId: row.conductId, label: row.label };
    const appEventId = await insertAppEvent(conn, "gazouLabel", "deleted", data);
    broadcasts.push({ appEventId, model: "gazouLabel", kind: "deleted", data });
  }
  await conn.query(`DELETE FROM visit_conduct_shinryou WHERE visit_conduct_id = ?`, [conductId]);
  for (const row of csRows) {
    const data = mapConductShinryou(row);
    const appEventId = await insertAppEvent(conn, "conductShinryou", "deleted", data);
    broadcasts.push({ appEventId, model: "conductShinryou", kind: "deleted", data });
  }
  await conn.query(`DELETE FROM visit_conduct_drug WHERE visit_conduct_id = ?`, [conductId]);
  for (const row of cdRows) {
    const data = mapConductDrug(row);
    const appEventId = await insertAppEvent(conn, "conductDrug", "deleted", data);
    broadcasts.push({ appEventId, model: "conductDrug", kind: "deleted", data });
  }
  await conn.query(`DELETE FROM visit_conduct_kizai WHERE visit_conduct_id = ?`, [conductId]);
  for (const row of ckRows) {
    const data = mapConductKizai(row);
    const appEventId = await insertAppEvent(conn, "conductKizai", "deleted", data);
    broadcasts.push({ appEventId, model: "conductKizai", kind: "deleted", data });
  }
  await conn.query<ResultSetHeader>(
    `DELETE FROM visit_conduct WHERE id = ?`,
    [conductId]
  );
  const appEventId = await insertAppEvent(conn, "conduct", "deleted", conduct);
  broadcasts.push({ appEventId, model: "conduct", kind: "deleted", data: conduct });
  return { value: undefined, broadcasts };
}

interface DiseaseRow extends RowDataPacket {
  diseaseId: number;
  patientId: number;
  shoubyoumeicode: number;
  startDate: string;
  endDate: string;
  endReasonStore: string;
}

function mapDisease(row: DiseaseRow): Disease {
  return diseaseSchema.parse(row);
}

interface ByoumeiMasterRow extends RowDataPacket {
  shoubyoumeicode: number;
  name: string;
  validFrom: string;
  validUpto: string;
}

function mapByoumeiMaster(row: ByoumeiMasterRow): ByoumeiMaster {
  return byoumeiMasterSchema.parse(row);
}

interface ShuushokugoMasterRow extends RowDataPacket {
  shuushokugocode: number;
  name: string;
}

function mapShuushokugoMaster(row: ShuushokugoMasterRow): ShuushokugoMaster {
  return shuushokugoMasterSchema.parse(row);
}

interface DiseaseAdjRow extends RowDataPacket {
  diseaseAdjId: number;
  diseaseId: number;
  shuushokugocode: number;
}

function mapDiseaseAdj(row: DiseaseAdjRow): DiseaseAdj {
  return diseaseAdjSchema.parse(row);
}

interface DiseaseWithMasterRow extends RowDataPacket {
  diseaseId: number;
  patientId: number;
  shoubyoumeicode: number;
  startDate: string;
  endDate: string;
  endReasonStore: string;
  byoumeiShoubyoumeicode: number;
  byoumeiName: string;
  byoumeiValidFrom: string;
  byoumeiValidUpto: string;
}

async function listDiseaseAdjEx(
  diseaseId: number,
  db: Queryable
): Promise<DiseaseData["adjList"]> {
  const rows = await queryRows<
    RowDataPacket & {
      diseaseAdjId: number;
      diseaseId: number;
      shuushokugocode: number;
      masterShuushokugocode: number;
      masterName: string;
    }
  >(
    db,
    `
      SELECT
        a.disease_adj_id AS diseaseAdjId,
        a.disease_id AS diseaseId,
        a.shuushokugocode,
        m.shuushokugocode AS masterShuushokugocode,
        m.name AS masterName
      FROM disease_adj a
      INNER JOIN shuushokugo_master m ON a.shuushokugocode = m.shuushokugocode
      WHERE a.disease_id = ?
      ORDER BY a.disease_adj_id
    `,
    [diseaseId]
  );
  return rows.map((row) => ({
    diseaseAdj: mapDiseaseAdj({
      diseaseAdjId: row.diseaseAdjId,
      diseaseId: row.diseaseId,
      shuushokugocode: row.shuushokugocode
    } as DiseaseAdjRow),
    shuushokugoMaster: mapShuushokugoMaster({
      shuushokugocode: row.masterShuushokugocode,
      name: row.masterName
    } as ShuushokugoMasterRow)
  }));
}

function mapDiseaseDataBase(row: DiseaseWithMasterRow): Omit<DiseaseData, "adjList"> {
  return {
    disease: mapDisease({
      diseaseId: row.diseaseId,
      patientId: row.patientId,
      shoubyoumeicode: row.shoubyoumeicode,
      startDate: row.startDate,
      endDate: row.endDate,
      endReasonStore: row.endReasonStore
    } as DiseaseRow),
    byoumeiMaster: mapByoumeiMaster({
      shoubyoumeicode: row.byoumeiShoubyoumeicode,
      name: row.byoumeiName,
      validFrom: row.byoumeiValidFrom,
      validUpto: row.byoumeiValidUpto
    } as ByoumeiMasterRow)
  };
}

async function listDiseaseExByWhere(
  whereSql: string,
  params: unknown[]
): Promise<DiseaseData[]> {
  const pool = getMysqlPool();
  const rows = await queryRows<DiseaseWithMasterRow>(
    pool,
    `
      SELECT
        d.disease_id AS diseaseId,
        d.patient_id AS patientId,
        d.shoubyoumeicode,
        d.start_date AS startDate,
        d.end_date AS endDate,
        d.end_reason AS endReasonStore,
        m.shoubyoumeicode AS byoumeiShoubyoumeicode,
        m.name AS byoumeiName,
        m.valid_from AS byoumeiValidFrom,
        m.valid_upto AS byoumeiValidUpto
      FROM disease d
      INNER JOIN shoubyoumei_master_arch m ON
        d.shoubyoumeicode = m.shoubyoumeicode AND
        m.valid_from <= d.start_date AND
        (m.valid_upto = '0000-00-00' OR d.start_date <= m.valid_upto)
      ${whereSql}
      ORDER BY d.start_date
    `,
    params
  );

  const result: DiseaseData[] = [];
  for (const row of rows) {
    const base = mapDiseaseDataBase(row);
    const adjList = await listDiseaseAdjEx(base.disease.diseaseId, pool);
    result.push(diseaseDataSchema.parse({ ...base, adjList }));
  }
  return result;
}

export async function listCurrentDiseaseEx(patientId: number): Promise<DiseaseData[]> {
  return listDiseaseExByWhere(
    `WHERE d.patient_id = ? AND d.end_date = '0000-00-00'`,
    [patientId]
  );
}

export async function listDiseaseEx(patientId: number): Promise<DiseaseData[]> {
  return listDiseaseExByWhere(`WHERE d.patient_id = ?`, [patientId]);
}

export async function listDiseaseExActiveAt(
  patientId: number,
  at: string
): Promise<DiseaseData[]> {
  return listDiseaseExByWhere(
    `WHERE d.patient_id = ? AND
      d.start_date <= DATE(?) AND
      (d.end_date = '0000-00-00' OR DATE(?) <= d.end_date)`,
    [patientId, at, at]
  );
}

export async function getDiseaseEx(diseaseId: number): Promise<DiseaseData> {
  const list = await listDiseaseExByWhere(`WHERE d.disease_id = ?`, [diseaseId]);
  if (list.length !== 1) {
    throw new NotFoundError(`Disease ${diseaseId} not found`);
  }
  return list[0];
}

export async function enterDiseaseEx(
  data: DiseaseEnterData,
  conn: PoolConnection
): Promise<Broadcasting<number>> {
  const parsed = diseaseEnterDataSchema.parse(data);
  const broadcasts: PendingBroadcast[] = [];
  const [insertDisease] = await conn.query<ResultSetHeader>(
    `
      INSERT INTO disease (
        patient_id,
        shoubyoumeicode,
        start_date,
        end_date,
        end_reason
      )
      VALUES (?, ?, ?, '0000-00-00', 'N')
    `,
    [parsed.patientId, parsed.byoumeicode, parsed.startDate]
  );
  const diseaseId = Number(insertDisease.insertId);
  for (const adjCode of parsed.adjCodes) {
    const [adjResult] = await conn.query<ResultSetHeader>(
      `INSERT INTO disease_adj (disease_id, shuushokugocode) VALUES (?, ?)`,
      [diseaseId, adjCode]
    );
    const data = {
      diseaseAdjId: Number(adjResult.insertId),
      diseaseId,
      shuushokugocode: adjCode
    };
    const appEventId = await insertAppEvent(conn, "diseaseAdj", "created", data);
    broadcasts.push({ appEventId, model: "diseaseAdj", kind: "created", data });
  }
  const diseaseRows = await queryRows<DiseaseRow>(
    conn,
    `SELECT disease_id AS diseaseId, patient_id AS patientId, shoubyoumeicode, start_date AS startDate, end_date AS endDate, end_reason AS endReasonStore FROM disease WHERE disease_id = ?`,
    [diseaseId]
  );
  if (diseaseRows.length > 0) {
    const data = mapDisease(diseaseRows[0]);
    const appEventId = await insertAppEvent(conn, "disease", "created", data);
    broadcasts.push({ appEventId, model: "disease", kind: "created", data });
  }
  return { value: diseaseId, broadcasts };
}

export async function deleteDiseaseEx(
  diseaseId: number,
  conn: PoolConnection
): Promise<Broadcasting<void>> {
  const broadcasts: PendingBroadcast[] = [];
  const adjRows = await queryRows<DiseaseAdjRow>(
    conn,
    `SELECT disease_adj_id AS diseaseAdjId, disease_id AS diseaseId, shuushokugocode FROM disease_adj WHERE disease_id = ?`,
    [diseaseId]
  );
  const diseaseRows = await queryRows<DiseaseRow>(
    conn,
    `SELECT disease_id AS diseaseId, patient_id AS patientId, shoubyoumeicode, start_date AS startDate, end_date AS endDate, end_reason AS endReasonStore FROM disease WHERE disease_id = ?`,
    [diseaseId]
  );
  if (diseaseRows.length === 0) {
    throw new NotFoundError(`Disease ${diseaseId} not found`);
  }
  const disease = mapDisease(diseaseRows[0]);
  for (const row of adjRows) {
    const data = mapDiseaseAdj(row);
    const appEventId = await insertAppEvent(conn, "diseaseAdj", "deleted", data);
    broadcasts.push({ appEventId, model: "diseaseAdj", kind: "deleted", data });
  }
  await conn.query(`DELETE FROM disease_adj WHERE disease_id = ?`, [diseaseId]);
  await conn.query<ResultSetHeader>(
    `DELETE FROM disease WHERE disease_id = ?`,
    [diseaseId]
  );
  const appEventId = await insertAppEvent(conn, "disease", "deleted", disease);
  broadcasts.push({ appEventId, model: "disease", kind: "deleted", data: disease });
  return { value: undefined, broadcasts };
}

export async function updateDisease(
  disease: Disease,
  conn: PoolConnection
): Promise<Broadcasting<void>> {
  const broadcasts: PendingBroadcast[] = [];
  const [result] = await conn.query<ResultSetHeader>(
    `
      UPDATE disease
      SET
        patient_id = ?,
        shoubyoumeicode = ?,
        start_date = ?,
        end_date = ?,
        end_reason = ?
      WHERE disease_id = ?
    `,
    [
      disease.patientId,
      disease.shoubyoumeicode,
      disease.startDate,
      disease.endDate,
      disease.endReasonStore,
      disease.diseaseId
    ]
  );
  if (result.affectedRows === 0) {
    throw new NotFoundError(`Disease ${disease.diseaseId} not found`);
  }
  const appEventId = await insertAppEvent(conn, "disease", "updated", disease);
  broadcasts.push({ appEventId, model: "disease", kind: "updated", data: disease });
  return { value: undefined, broadcasts };
}

export async function endDisease(
  diseaseId: number,
  endDate: string,
  endReason: string,
  conn: PoolConnection
): Promise<Broadcasting<void>> {
  const broadcasts: PendingBroadcast[] = [];
  const [result] = await conn.query<ResultSetHeader>(
    `
      UPDATE disease
      SET end_date = DATE(?), end_reason = ?
      WHERE disease_id = ?
    `,
    [endDate, endReason, diseaseId]
  );
  if (result.affectedRows === 0) {
    throw new NotFoundError(`Disease ${diseaseId} not found`);
  }
  const rows = await queryRows<DiseaseRow>(
    conn,
    `SELECT disease_id AS diseaseId, patient_id AS patientId, shoubyoumeicode, start_date AS startDate, end_date AS endDate, end_reason AS endReasonStore FROM disease WHERE disease_id = ?`,
    [diseaseId]
  );
  if (rows.length > 0) {
    const data = mapDisease(rows[0]);
    const appEventId = await insertAppEvent(conn, "disease", "updated", data);
    broadcasts.push({ appEventId, model: "disease", kind: "updated", data });
  }
  return { value: undefined, broadcasts };
}

export async function updateDiseaseEx(
  disease: Disease,
  shuushokugocodes: number[],
  conn: PoolConnection
): Promise<Broadcasting<void>> {
  const broadcasts: PendingBroadcast[] = [];
  const [updateResult] = await conn.query<ResultSetHeader>(
    `
      UPDATE disease
      SET
        patient_id = ?,
        shoubyoumeicode = ?,
        start_date = ?,
        end_date = ?,
        end_reason = ?
      WHERE disease_id = ?
    `,
    [
      disease.patientId,
      disease.shoubyoumeicode,
      disease.startDate,
      disease.endDate,
      disease.endReasonStore,
      disease.diseaseId
    ]
  );
  if (updateResult.affectedRows === 0) {
    throw new NotFoundError(`Disease ${disease.diseaseId} not found`);
  }

  const curAdjRows = await queryRows<DiseaseAdjRow>(
    conn,
    `
      SELECT
        disease_adj_id AS diseaseAdjId,
        disease_id AS diseaseId,
        shuushokugocode
      FROM disease_adj
      WHERE disease_id = ?
      ORDER BY disease_adj_id
    `,
    [disease.diseaseId]
  );
  const curCodes = curAdjRows.map((row) => row.shuushokugocode);
  const same =
    curCodes.length === shuushokugocodes.length &&
    curCodes.every((value, index) => value === shuushokugocodes[index]);
  if (same) {
    return { value: undefined, broadcasts };
  }

  const oldAdjs = curAdjRows.map(mapDiseaseAdj);
  for (const adj of oldAdjs) {
    const appEventId = await insertAppEvent(conn, "diseaseAdj", "deleted", adj);
    broadcasts.push({ appEventId, model: "diseaseAdj", kind: "deleted", data: adj });
  }
  await conn.query(`DELETE FROM disease_adj WHERE disease_id = ?`, [disease.diseaseId]);
  for (const code of shuushokugocodes) {
    const [adjResult] = await conn.query<ResultSetHeader>(
      `INSERT INTO disease_adj (disease_id, shuushokugocode) VALUES (?, ?)`,
      [disease.diseaseId, code]
    );
    const data = {
      diseaseAdjId: Number(adjResult.insertId),
      diseaseId: disease.diseaseId,
      shuushokugocode: code
    };
    const appEventId = await insertAppEvent(conn, "diseaseAdj", "created", data);
    broadcasts.push({ appEventId, model: "diseaseAdj", kind: "created", data });
  }
  const appEventId = await insertAppEvent(conn, "disease", "updated", disease);
  broadcasts.push({ appEventId, model: "disease", kind: "updated", data: disease });
  return { value: undefined, broadcasts };
}

export async function listDiseaseActiveAt(
  patientId: number,
  from: string,
  upto: string
): Promise<Disease[]> {
  const pool = getMysqlPool();
  const rows = await queryRows<DiseaseRow>(
    pool,
    `
      SELECT
        disease_id AS diseaseId,
        patient_id AS patientId,
        shoubyoumeicode,
        start_date AS startDate,
        end_date AS endDate,
        end_reason AS endReasonStore
      FROM disease
      WHERE
        patient_id = ? AND
        start_date <= DATE(?) AND
        (end_date = '0000-00-00' OR DATE(?) <= end_date)
      ORDER BY start_date, disease_id
    `,
    [patientId, upto, from]
  );
  return rows.map(mapDisease);
}

export async function searchByoumeiMaster(
  text: string,
  at: string
): Promise<ByoumeiMaster[]> {
  const pool = getMysqlPool();
  const rows = await queryRows<ByoumeiMasterRow>(
    pool,
    `
      SELECT
        shoubyoumeicode,
        name,
        valid_from AS validFrom,
        valid_upto AS validUpto
      FROM shoubyoumei_master_arch
      WHERE
        name LIKE ? AND
        valid_from <= DATE(?) AND
        (valid_upto = '0000-00-00' OR DATE(?) <= valid_upto)
      ORDER BY name
    `,
    [`%${text}%`, at, at]
  );
  return rows.map(mapByoumeiMaster);
}

export async function resolveByoumeiMasterByName(
  name: string,
  at: string
): Promise<ByoumeiMaster | null> {
  const pool = getMysqlPool();
  const rows = await queryRows<ByoumeiMasterRow>(
    pool,
    `
      SELECT
        shoubyoumeicode,
        name,
        valid_from AS validFrom,
        valid_upto AS validUpto
      FROM shoubyoumei_master_arch
      WHERE
        name = ? AND
        valid_from <= DATE(?) AND
        (valid_upto = '0000-00-00' OR DATE(?) <= valid_upto)
      ORDER BY valid_from DESC
    `,
    [name, at, at]
  );
  return rows.length === 1 ? mapByoumeiMaster(rows[0]) : null;
}

export async function searchShuushokugoMaster(
  text: string
): Promise<ShuushokugoMaster[]> {
  const pool = getMysqlPool();
  const rows = await queryRows<ShuushokugoMasterRow>(
    pool,
    `
      SELECT shuushokugocode, name
      FROM shuushokugo_master
      WHERE name LIKE ?
    `,
    [`%${text}%`]
  );
  return rows.map(mapShuushokugoMaster);
}

export async function resolveShuushokugoMasterByName(
  name: string
): Promise<ShuushokugoMaster | null> {
  const pool = getMysqlPool();
  const rows = await queryRows<ShuushokugoMasterRow>(
    pool,
    `
      SELECT shuushokugocode, name
      FROM shuushokugo_master
      WHERE name = ?
      ORDER BY shuushokugocode
    `,
    [name]
  );
  return rows.length === 1 ? mapShuushokugoMaster(rows[0]) : null;
}
