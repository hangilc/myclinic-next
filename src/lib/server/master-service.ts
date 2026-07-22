import type { RowDataPacket } from "mysql2/promise";

import { getMysqlPool, queryRows } from "@/lib/server/database";
import {
  iyakuhinMasterSchema,
  type IyakuhinMaster
} from "@/lib/models/iyakuhin-master";
import {
  shinryouMasterSchema,
  type ShinryouMaster
} from "@/lib/models/shinryou-master";
import { kizaiMasterSchema, type KizaiMaster } from "@/lib/models/kizai-master";
import { NotFoundError } from "@/lib/server/patient-service";

interface IyakuhinMasterRow extends RowDataPacket {
  iyakuhincode: number;
  yakkacode: string;
  name: string;
  yomi: string;
  unit: string;
  yakkaStore: string;
  madoku: string;
  kouhatsu: string;
  zaikei: string;
  validFrom: string;
  validUpto: string;
  senteiRyouyouKubun: number;
  ippanmei: string;
  ippanmeicode: string;
  choukiShuusaihinKanren: number;
  ippanmeiShohouKasanKubun: number;
}

interface ShinryouMasterRow extends RowDataPacket {
  shinryoucode: number;
  name: string;
  tensuuStore: string;
  tensuuShikibetsu: string;
  shuukeisaki: string;
  houkatsukensa: string;
  oushinkubun: string;
  kensagroup: string;
  validFrom: string;
  validUpto: string;
  chuukasan: number | null;
  chuukasanOrder: string | null;
}

interface KizaiMasterRow extends RowDataPacket {
  kizaicode: number;
  name: string;
  yomi: string;
  unit: string;
  kingakuStore: string;
  validFrom: string;
  validUpto: string;
}

function mapIyakuhin(row: IyakuhinMasterRow): IyakuhinMaster {
  return iyakuhinMasterSchema.parse(row);
}

function mapShinryou(row: ShinryouMasterRow): ShinryouMaster {
  return shinryouMasterSchema.parse({
    ...row,
    chuukasan: row.chuukasan ?? undefined,
    chuukasanOrder: row.chuukasanOrder ?? undefined
  });
}

function mapKizai(row: KizaiMasterRow): KizaiMaster {
  return kizaiMasterSchema.parse(row);
}

const IYAKUHIN_SELECT = `
  SELECT
    iyakuhincode,
    yakkacode,
    name,
    yomi,
    unit,
    yakka AS yakkaStore,
    madoku,
    kouhatsu,
    zaikei,
    valid_from AS validFrom,
    valid_upto AS validUpto,
    sentei_ryouyou_kubun AS senteiRyouyouKubun,
    ippanmei,
    ippanmeicode,
    chouki_shuusaihin_kanren AS choukiShuusaihinKanren,
    ippanmei_shohou_kasan_kubun AS ippanmeiShohouKasanKubun
  FROM iyakuhin_master_arch
`;

const SHINRYOU_SELECT = `
  SELECT
    shinryoucode,
    name,
    tensuu AS tensuuStore,
    tensuu_shikibetsu AS tensuuShikibetsu,
    shuukeisaki,
    houkatsukensa,
    oushinkubun,
    kensagroup,
    valid_from AS validFrom,
    valid_upto AS validUpto,
    chuukasan,
    chuukasan_order AS chuukasanOrder
  FROM shinryoukoui_master_arch
`;

const KIZAI_SELECT = `
  SELECT
    kizaicode,
    name,
    yomi,
    unit,
    kingaku AS kingakuStore,
    valid_from AS validFrom,
    valid_upto AS validUpto
  FROM tokuteikizai_master_arch
`;

const ACTIVE_AT = `
  valid_from <= DATE(?) AND (valid_upto = '0000-00-00' OR DATE(?) <= valid_upto)
`;

export async function searchIyakuhinMaster(
  text: string,
  at: string
): Promise<IyakuhinMaster[]> {
  const rows = await queryRows<IyakuhinMasterRow>(
    getMysqlPool(),
    `
      ${IYAKUHIN_SELECT}
      WHERE name LIKE ? AND ${ACTIVE_AT}
      ORDER BY yomi
    `,
    [`%${text}%`, at, at]
  );
  return rows.map(mapIyakuhin);
}

export async function findIyakuhinMasterByName(
  name: string,
  at: string
): Promise<IyakuhinMaster | null> {
  const rows = await queryRows<IyakuhinMasterRow>(
    getMysqlPool(),
    `
      ${IYAKUHIN_SELECT}
      WHERE name = ? AND ${ACTIVE_AT}
      ORDER BY yomi
    `,
    [name, at, at]
  );
  if (rows.length === 0) {
    return null;
  }
  if (rows.length > 1) {
    throw new Error(`multiple matches for ${name}`);
  }
  return mapIyakuhin(rows[0]);
}

export async function listIyakuhinMasterByIppanmei(
  ippanmei: string,
  at: string
): Promise<IyakuhinMaster[]> {
  const rows = await queryRows<IyakuhinMasterRow>(
    getMysqlPool(),
    `
      ${IYAKUHIN_SELECT}
      WHERE ippanmei = ? AND ${ACTIVE_AT}
      ORDER BY yomi
    `,
    [ippanmei, at, at]
  );
  return rows.map(mapIyakuhin);
}

export async function listIyakuhinMasterByIppanmeicode(
  ippanmeicode: string,
  at: string
): Promise<IyakuhinMaster[]> {
  const rows = await queryRows<IyakuhinMasterRow>(
    getMysqlPool(),
    `
      ${IYAKUHIN_SELECT}
      WHERE ippanmeicode = ? AND ${ACTIVE_AT}
      ORDER BY yomi
    `,
    [ippanmeicode, at, at]
  );
  return rows.map(mapIyakuhin);
}

export async function getIyakuhinMaster(
  iyakuhincode: number,
  at: string
): Promise<IyakuhinMaster> {
  const rows = await queryRows<IyakuhinMasterRow>(
    getMysqlPool(),
    `
      ${IYAKUHIN_SELECT}
      WHERE iyakuhincode = ? AND ${ACTIVE_AT}
      LIMIT 1
    `,
    [iyakuhincode, at, at]
  );
  if (rows.length === 0) {
    throw new NotFoundError(`Iyakuhin master ${iyakuhincode} not found`);
  }
  return mapIyakuhin(rows[0]);
}

export async function searchShinryouMaster(
  text: string,
  at: string
): Promise<ShinryouMaster[]> {
  const rows = await queryRows<ShinryouMasterRow>(
    getMysqlPool(),
    `
      ${SHINRYOU_SELECT}
      WHERE name LIKE ? AND ${ACTIVE_AT}
    `,
    [`%${text}%`, at, at]
  );
  return rows.map(mapShinryou);
}

export async function searchKizaiMaster(
  text: string,
  at: string
): Promise<KizaiMaster[]> {
  const rows = await queryRows<KizaiMasterRow>(
    getMysqlPool(),
    `
      ${KIZAI_SELECT}
      WHERE name LIKE ? AND ${ACTIVE_AT}
    `,
    [`%${text}%`, at, at]
  );
  return rows.map(mapKizai);
}

export async function resolveShinryoucode(
  shinryoucode: number,
  at: string
): Promise<number | null> {
  const rows = await queryRows<RowDataPacket & { code: number }>(
    getMysqlPool(),
    `
      SELECT shinryoucode AS code
      FROM shinryoukoui_master_arch
      WHERE shinryoucode = ? AND ${ACTIVE_AT}
      LIMIT 1
    `,
    [shinryoucode, at, at]
  );
  return rows.length > 0 ? rows[0].code : null;
}

export async function resolveShinryoucodeByName(
  name: string,
  at: string
): Promise<number | null> {
  const rows = await queryRows<RowDataPacket & { code: number }>(
    getMysqlPool(),
    `
      SELECT shinryoucode AS code
      FROM shinryoukoui_master_arch
      WHERE name = ? AND ${ACTIVE_AT}
      ORDER BY valid_from DESC
      LIMIT 1
    `,
    [name, at, at]
  );
  return rows.length > 0 ? rows[0].code : null;
}

export async function resolveIyakuhincodeByName(
  name: string,
  at: string
): Promise<number | null> {
  const rows = await queryRows<RowDataPacket & { code: number }>(
    getMysqlPool(),
    `
      SELECT iyakuhincode AS code
      FROM iyakuhin_master_arch
      WHERE name = ? AND ${ACTIVE_AT}
      ORDER BY valid_from DESC
      LIMIT 1
    `,
    [name, at, at]
  );
  return rows.length > 0 ? rows[0].code : null;
}

export async function getKizaiMaster(
  kizaicode: number,
  at: string
): Promise<KizaiMaster> {
  const rows = await queryRows<KizaiMasterRow>(
    getMysqlPool(),
    `
      ${KIZAI_SELECT}
      WHERE kizaicode = ? AND ${ACTIVE_AT}
      LIMIT 1
    `,
    [kizaicode, at, at]
  );
  if (rows.length === 0) {
    throw new NotFoundError(`Kizai master ${kizaicode} not found`);
  }
  return mapKizai(rows[0]);
}

export async function resolveKizaicodeByName(
  name: string,
  at: string
): Promise<number | null> {
  const rows = await queryRows<RowDataPacket & { code: number }>(
    getMysqlPool(),
    `
      SELECT kizaicode AS code
      FROM tokuteikizai_master_arch
      WHERE name = ? AND ${ACTIVE_AT}
      ORDER BY valid_from DESC
      LIMIT 1
    `,
    [name, at, at]
  );
  return rows.length > 0 ? rows[0].code : null;
}

export async function resolveKizaicode(
  kizaicode: number,
  at: string
): Promise<number | null> {
  const rows = await queryRows<RowDataPacket & { code: number }>(
    getMysqlPool(),
    `
      SELECT kizaicode AS code
      FROM tokuteikizai_master_arch
      WHERE kizaicode = ? AND ${ACTIVE_AT}
      LIMIT 1
    `,
    [kizaicode, at, at]
  );
  return rows.length > 0 ? rows[0].code : null;
}
