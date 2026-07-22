import { mkdir, readFile, writeFile } from "fs/promises";
import path from "path";

import type { Pool, PoolConnection, RowDataPacket } from "mysql2/promise";

import { getMysqlPool, queryRows, type Queryable } from "@/lib/server/database";
import { insertAppEvent } from "@/lib/app-event/insert-app-event";
import type { Broadcasting, PendingBroadcast } from "@/lib/server/event-broadcaster";
import { clinicInfoSchema, type ClinicInfo } from "@/lib/models/clinic-info";
import { onshiSchema, type Onshi } from "@/lib/models/onshi";
import { usageMasterSchema, type UsageMaster } from "@/lib/models/usage-master";
import { getConfigValue } from "@/lib/server/config-service";
import { NotFoundError, getPatientOrThrow } from "@/lib/server/patient-service";
import { requireConfigDir, requireDataDir } from "./file-service";

export class UtilityOperationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "UtilityOperationError";
  }
}

interface OnshiRow extends RowDataPacket {
  visitId: number;
  kakunin: string;
}

interface UsageMasterRow extends RowDataPacket {
  usage_code: string;
  kubun_code: string;
  kubun_name: string;
  detail_kubun_code: string;
  detail_kubun_name: string;
  timing_code: string;
  timing_name: string;
  usage_name: string;
  usage_code_kubun: string;
  tonpuku_condition: string;
  admin_timing: string;
  admin_time: string;
  admin_interval: string;
  admin_location: string;
  usage_kana: string;
}


function parseCsvLine(line: string): string[] {
  const result: string[] = [];
  let cur = "";
  let inQuotes = false;
  for (let i = 0; i < line.length; i += 1) {
    const ch = line[i];
    if (ch === '"') {
      if (inQuotes && line[i + 1] === '"') {
        cur += '"';
        i += 1;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (ch === "," && !inQuotes) {
      result.push(cur);
      cur = "";
    } else {
      cur += ch;
    }
  }
  result.push(cur);
  return result;
}

function parseSimpleYamlMap(content: string): Record<string, string> {
  const result: Record<string, string> = {};
  const lines = content.split(/\r?\n/);
  for (const rawLine of lines) {
    const line = rawLine.trim();
    if (!line || line.startsWith("#")) {
      continue;
    }
    const idx = line.indexOf(":");
    if (idx < 0) {
      continue;
    }
    const key = line.slice(0, idx).trim();
    let value = line.slice(idx + 1).trim();
    if (
      (value.startsWith('"') && value.endsWith('"')) ||
      (value.startsWith("'") && value.endsWith("'"))
    ) {
      value = value.slice(1, -1);
    }
    result[key] = value;
  }
  return result;
}

function mapOnshi(row: OnshiRow): Onshi {
  return onshiSchema.parse({
    visitId: row.visitId,
    kakunin: typeof row.kakunin === "string" ? row.kakunin : JSON.stringify(row.kakunin),
  });
}

function mapUsageMaster(row: UsageMasterRow): UsageMaster {
  return usageMasterSchema.parse({
    usage_code: row.usage_code,
    kubun_code: row.kubun_code,
    kubun_name: row.kubun_name,
    detail_kubun_code: row.detail_kubun_code,
    detail_kubun_name: row.detail_kubun_name,
    timing_code: row.timing_code,
    timing_name: row.timing_name,
    usage_name: row.usage_name,
    usage_code_kubun: row.usage_code_kubun,
    tonpuku_condition: row.tonpuku_condition,
    admin_timing: row.admin_timing,
    admin_time: row.admin_time,
    admin_interval: row.admin_interval,
    admin_location: row.admin_location,
    usage_kana: row.usage_kana
  });
}

// function requireDataDir(): string {
//   const dir = process.env.MYCLINIC_DATA_DIR;
//   if (!dir) {
//     throw new UtilityOperationError("MYCLINIC_DATA_DIR is not configured");
//   }
//   return dir;
// }

// function requireConfigDir(): string {
//   // const dir = process.env.MYCLINIC_CONFIG_DIR;
//   const dir = path.join(requireDataDir(), "config");
//   if (!dir) {
//     throw new UtilityOperationError("MYCLINIC_CONFIG_DIR is not configured");
//   }
//   return dir;
// }

function requireShujiiDir(): string {
  const dataDir = process.env.MYCLINIC_DATA_DIR;
  if (!dataDir) {
    throw new UtilityOperationError("MYCLINIC_DATA_DIR is not configured");
  }
  return path.join(dataDir, "shujii");
}

export async function getOnshi(visitId: number): Promise<Onshi> {
  const pool = getMysqlPool();
  const rows = await queryRows<OnshiRow>(
    pool,
    `
      SELECT
        visit_id AS visitId,
        kakunin
      FROM onshi
      WHERE visit_id = ?
      LIMIT 1
    `,
    [visitId]
  );
  if (rows.length === 0) {
    throw new NotFoundError(`Onshi for visit ${visitId} not found`);
  }
  return mapOnshi(rows[0]);
}

export async function findOnshi(visitId: number): Promise<Onshi | null> {
  const pool = getMysqlPool();
  const rows = await queryRows<OnshiRow>(
    pool,
    `
      SELECT
        visit_id AS visitId,
        kakunin
      FROM onshi
      WHERE visit_id = ?
      LIMIT 1
    `,
    [visitId]
  );
  return rows.length > 0 ? mapOnshi(rows[0]) : null;
}

export async function setOnshi(
  onshi: Onshi,
  conn: PoolConnection
): Promise<Broadcasting<void>> {
  const broadcasts: PendingBroadcast[] = [];
  const existing = await findOnshi(onshi.visitId);
  if (existing) {
    const deletedAppEventId = await insertAppEvent(conn, "onshi", "deleted", existing);
    broadcasts.push({ appEventId: deletedAppEventId, model: "onshi", kind: "deleted", data: existing });
  }
  await conn.query(`DELETE FROM onshi WHERE visit_id = ?`, [onshi.visitId]);
  await conn.query(
    `INSERT INTO onshi (visit_id, kakunin) VALUES (?, ?)`,
    [onshi.visitId, onshi.kakunin]
  );
  const createdAppEventId = await insertAppEvent(conn, "onshi", "created", onshi);
  broadcasts.push({ appEventId: createdAppEventId, model: "onshi", kind: "created", data: onshi });
  return { value: undefined, broadcasts };
}

export async function clearOnshi(
  visitId: number,
  conn: PoolConnection
): Promise<Broadcasting<void>> {
  const broadcasts: PendingBroadcast[] = [];
  const existing = await findOnshi(visitId);
  await conn.query(`DELETE FROM onshi WHERE visit_id = ?`, [visitId]);
  if (existing) {
    const appEventId = await insertAppEvent(conn, "onshi", "deleted", existing);
    broadcasts.push({ appEventId, model: "onshi", kind: "deleted", data: existing });
  }
  return { value: undefined, broadcasts };
}

export async function batchProbeOnshi(visitIds: number[]): Promise<number[]> {
  if (visitIds.length === 0) {
    return [];
  }
  const placeholders = visitIds.map(() => "?").join(", ");
  const pool = getMysqlPool();
  const rows = await queryRows<RowDataPacket & { visitId: number }>(
    pool,
    `
      SELECT DISTINCT visit_id AS visitId
      FROM onshi
      WHERE visit_id IN (${placeholders})
    `,
    visitIds
  );
  const found = new Set(rows.map((row) => row.visitId));
  return visitIds.filter((visitId) => found.has(visitId));
}

export async function selectUsageMasterByUsageName(
  name: string
): Promise<UsageMaster[]> {
  const pool = getMysqlPool();
  const rows = await queryRows<UsageMasterRow>(
    pool,
    `
      SELECT *
      FROM usage_master
      WHERE usage_name LIKE ?
      ORDER BY usage_code
    `,
    [`%${name}%`]
  );
  return rows.map(mapUsageMaster);
}

export async function findUsageMasterByUsageName(
  name: string
): Promise<UsageMaster | null> {
  const pool = getMysqlPool();
  const rows = await queryRows<UsageMasterRow>(
    pool,
    `
      SELECT *
      FROM usage_master
      WHERE usage_name = ?
      ORDER BY usage_code
    `,
    [name]
  );
  if (rows.length === 0) {
    return null;
  }
  if (rows.length > 1) {
    throw new UtilityOperationError(`multiple usage master matches for ${name}`);
  }
  return mapUsageMaster(rows[0]);
}

export async function getUsageMaster(code: string): Promise<UsageMaster> {
  const pool = getMysqlPool();
  const rows = await queryRows<UsageMasterRow>(
    pool,
    `
      SELECT *
      FROM usage_master
      WHERE usage_code = ?
      LIMIT 1
    `,
    [code]
  );
  if (rows.length === 0) {
    throw new NotFoundError(`Usage master ${code} not found`);
  }
  return mapUsageMaster(rows[0]);
}

export async function dictGet(key: string): Promise<string> {
  const filePath = path.join(requireDataDir(), "dict.yaml");
  const content = await readFile(filePath, "utf8");
  const dict = parseSimpleYamlMap(content);
  const entry = dict[key];
  return entry ?? "";
}

function serializeSimpleYamlMap(dict: Record<string, string>): string {
  return Object.entries(dict)
    .map(([k, v]) => `${k}: ${v}`)
    .join("\n") + "\n";
}

export async function dictSet(key: string, value: string): Promise<void> {
  const filePath = path.join(requireDataDir(), "dict.yaml");
  let dict: Record<string, string> = {};
  try {
    const content = await readFile(filePath, "utf8");
    dict = parseSimpleYamlMap(content);
  } catch (error) {
    if (
      !(error && typeof error === "object" && "code" in error &&
        (error as NodeJS.ErrnoException).code === "ENOENT")
    ) {
      throw error;
    }
  }
  dict[key] = value;
  await writeFile(filePath, serializeSimpleYamlMap(dict), { mode: 0o640 });
}

export async function getClinicInfo(): Promise<ClinicInfo> {
  const configValue = await getConfigValue("clinic-info");
  if (configValue && typeof configValue === "object") {
    return clinicInfoSchema.parse(configValue);
  }

  const clinicInfoPath = path.join(requireConfigDir(), "clinic-info.yml");
  const content = await readFile(clinicInfoPath, "utf8");
  const doc = parseSimpleYamlMap(content);
  return clinicInfoSchema.parse({
    name: doc.name ?? "",
    postalCode: doc["postal-code"] ?? "",
    address: doc.address ?? "",
    tel: doc.tel ?? "",
    fax: doc.fax ?? "",
    todoufukencode: doc.todoufukencode ?? "",
    tensuuhyoucode: doc.tensuuhyoucode ?? "",
    kikancode: doc.kikancode ?? "",
    homepage: doc.homepage ?? "",
    doctorName: doc["doctor-name"] ?? "",
    doctorLastName: doc["doctor-last-name"] ?? "",
    doctorFirstName: doc["doctor-first-name"] ?? ""
  });
}

export async function searchShohouSample(text: string): Promise<string[]> {
  const filePath = path.join(requireDataDir(), "shohou-sample.txt");
  const content = await readFile(filePath, "utf8");
  return content
    .split("\n\n")
    .map((entry) => entry.trim())
    .filter((entry) => entry.length > 0 && entry.includes(text));
}

export async function getWebphoneToken(): Promise<string> {
  const token = process.env.MYCLINIC_WEBPHONE_TOKEN ?? process.env.TWILIO_WEBPHONE_TOKEN;
  if (!token) {
    throw new UtilityOperationError("Webphone token is not configured");
  }
  return token;
}

export async function getYjCodeByName(name: string): Promise<string | null> {
  const yjCodeFile = process.env.MYCLINIC_YJCODE_FILE;
  if (!yjCodeFile) {
    throw new UtilityOperationError("MYCLINIC_YJCODE_FILE is not configured");
  }
  const content = await readFile(yjCodeFile, "utf8");
  const lines = content.split(/\r?\n/).filter((line) => line.length > 0);
  if (lines.length === 0) {
    return null;
  }
  const header = parseCsvLine(lines[0]);
  const yjCodeCol = header.findIndex((item) => item === "ＹＪコード");
  const nameCol = header.findIndex((item) => item === "医薬品名");
  if (yjCodeCol < 0 || nameCol < 0) {
    throw new UtilityOperationError("Required columns not found in YJ code CSV");
  }

  for (let i = 1; i < lines.length; i += 1) {
    const row = parseCsvLine(lines[i]);
    if (row.length <= Math.max(yjCodeCol, nameCol)) {
      continue;
    }
    if (row[nameCol] === name) {
      return row[yjCodeCol];
    }
  }
  return null;
}

function createPatientShujiiDirName(
  lastName: string,
  firstName: string,
  patientId: number
): string {
  const patientDir = `${lastName}${firstName}-${patientId}`;
  if (patientDir.includes("/") || patientDir.includes("\\")) {
    throw new UtilityOperationError(`Invalid patient name: ${patientDir}`);
  }
  return patientDir;
}

export async function getShujiiMasterText(patientId: number): Promise<string> {
  const patient = await getPatientOrThrow(patientId);
  const dirName = createPatientShujiiDirName(
    patient.lastName,
    patient.firstName,
    patient.patientId
  );
  const dir = path.join(requireShujiiDir(), dirName);
  await mkdir(dir, { recursive: true });

  const fileName = `${patient.lastName}${patient.firstName}.txt`;
  const filePath = path.join(dir, fileName);
  try {
    return await readFile(filePath, "utf8");
  } catch (error) {
    if (
      error &&
      typeof error === "object" &&
      "code" in error &&
      (error as NodeJS.ErrnoException).code === "ENOENT"
    ) {
      return "";
    }
    throw error;
  }
}

export async function saveShujiiMasterText(
  patientId: number,
  bodyText: string
): Promise<void> {
  const patient = await getPatientOrThrow(patientId);
  const dirName = createPatientShujiiDirName(
    patient.lastName,
    patient.firstName,
    patient.patientId
  );
  const dir = path.join(requireShujiiDir(), dirName);
  await mkdir(dir, { recursive: true });

  let text = bodyText;
  try {
    const parsed = JSON.parse(bodyText);
    if (typeof parsed === "string") {
      text = parsed;
    }
  } catch {
    // Keep raw body when it is not a JSON string payload.
  }

  const fileName = `${patient.lastName}${patient.firstName}.txt`;
  const filePath = path.join(dir, fileName);
  await writeFile(filePath, text, { mode: 0o640 });
}

export async function getRyouyouKeikakushoMasterText(
  patientId: number
): Promise<unknown> {
  const dir = path.join(requireConfigDir(), "ryouyou-keikakusho");
  await mkdir(dir, { recursive: true });
  const filePath = path.join(dir, `RK-${patientId}.json`);
  try {
    const content = await readFile(filePath, "utf8");
    let parsed = JSON.parse(content);
    if (typeof parsed === "string") {
      parsed = JSON.parse(parsed);
    }
    return parsed;
  } catch (error) {
    if (
      error &&
      typeof error === "object" &&
      "code" in error &&
      (error as NodeJS.ErrnoException).code === "ENOENT"
    ) {
      return null;
    }
    throw error;
  }
}

export async function saveRyouyouKeikakushoMasterText(
  patientId: number,
  content: string
): Promise<void> {
  const dir = path.join(requireConfigDir(), "ryouyou-keikakusho");
  await mkdir(dir, { recursive: true });
  const filePath = path.join(dir, `RK-${patientId}.json`);
  await writeFile(filePath, content, { mode: 0o640 });
}
