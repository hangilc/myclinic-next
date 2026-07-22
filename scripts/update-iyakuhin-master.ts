#!/usr/bin/env node

// Full refresh of the 医薬品マスター (iyakuhin/drug master) in the database.
//
// Reads the official iyakuhin master CSV, converts every row to a master record
// effective from VALID-FROM, then closes off all currently active masters
// (valid_upto set to the day before VALID-FROM) and inserts the new records into
// the `iyakuhin_master_arch` table.
//
// Rows are skipped when:
//   - 変更区分 is 1 (抹消) or 9 (廃止), or
//   - the 薬価 (yakka) string is longer than 10 characters.
//
// Usage (from repo root):
//   npx tsx scripts/update-iyakuhin-master.ts --env-file=<path> <CSV-FILENAME> <VALID-FROM>
//
// --env-file is required and supplies DB connection settings
// (MYCLINIC_DB_HOST / _USER / _PASS / _PORT / _NAME).
// VALID-FROM is YYYY-MM-DD.
//
// Example:
//   npx tsx scripts/update-iyakuhin-master.ts --env-file=.env.prod master.csv 2026-06-01
//
// Ported from myclinic-python/update-iyakuhin-master.py.

import fs from "node:fs";
import path from "node:path";
import readline from "node:readline";
import iconv from "iconv-lite";
import mysql from "mysql2/promise";
import type { ResultSetHeader } from "mysql2";

const USAGE =
  "Usage: npx tsx scripts/update-iyakuhin-master.ts --env-file=<path> <CSV-FILENAME> <VALID-FROM (YYYY-MM-DD)>";

// ---------------------------------------------------------------------------
// Domain model
// ---------------------------------------------------------------------------

interface IyakuhinMaster {
  iyakuhincode: number;
  yakkacode: string;
  name: string;
  yomi: string;
  unit: string;
  yakka: string;
  madoku: number;
  kouhatsu: number;
  zaikei: number;
  validFrom: string;
  validUpto: string;
  senteiRyouyouKubun: number;
  ippanmei: string;
  ippanmeicode: string;
  choukiShuusaihinKanren: number;
  ippanmeiShohouKasanKubun: string;
}

// The subset of the 42-column iyakuhin master CSV that feeds a master record.
// (The Python IyakuhinMasterCSV parses every column; only these are used.)
interface IyakuhinMasterRow {
  henkouKubun: number; // 変更区分 (col 1)
  iyakuhincode: number; // 医薬品コード (col 3)
  name: string; // 漢字名称 (col 5)
  yomi: string; // カナ名称 (col 7)
  unit: string; // 単位漢字名称 (col 10)
  yakka: string; // 新又は現金額 (col 12)
  madoku: number; // 麻薬毒薬等区分 (col 14)
  kouhatsu: number; // 後発品 (col 17)
  zaikei: number; // 剤形 (col 28)
  yakkacode: string; // 薬価基準収載医薬品コード (col 32)
  ippanmeicode: string; // 一般名コード (col 37)
  ippanmei: string; // 一般名処方標準記載 (col 38)
  ippanmeiShohouKasanKubun: string; // 一般名処方加算対象区分 (col 39)
  choukiShuusaihinKanren: number; // 長期収載品関連 (col 41)
  senteiRyouyouKubun: number; // 選定療養区分 (col 42)
}

// ---------------------------------------------------------------------------
// CSV row helpers (1-indexed to mirror the Python int_item/str_item helpers)
// ---------------------------------------------------------------------------

const strItem = (row: string[], index: number): string => row[index - 1];

const intItem = (row: string[], index: number): number => {
  const raw = row[index - 1];
  const value = Number.parseInt(raw, 10);
  if (Number.isNaN(value)) {
    throw new Error(
      `Expected integer at column ${index}, got ${JSON.stringify(raw)}`,
    );
  }
  return value;
};

const parseRow = (row: string[]): IyakuhinMasterRow => ({
  henkouKubun: intItem(row, 1),
  iyakuhincode: intItem(row, 3),
  name: strItem(row, 5),
  yomi: strItem(row, 7),
  unit: strItem(row, 10),
  yakka: strItem(row, 12),
  madoku: intItem(row, 14),
  kouhatsu: intItem(row, 17),
  zaikei: intItem(row, 28),
  yakkacode: strItem(row, 32),
  ippanmeicode: strItem(row, 37),
  ippanmei: strItem(row, 38),
  ippanmeiShohouKasanKubun: strItem(row, 39),
  choukiShuusaihinKanren: intItem(row, 41),
  senteiRyouyouKubun: intItem(row, 42),
});

const toMaster = (r: IyakuhinMasterRow, validFrom: string): IyakuhinMaster => ({
  iyakuhincode: r.iyakuhincode,
  yakkacode: r.yakkacode,
  name: r.name,
  yomi: r.yomi,
  unit: r.unit,
  yakka: r.yakka,
  madoku: r.madoku,
  kouhatsu: r.kouhatsu,
  zaikei: r.zaikei,
  validFrom,
  validUpto: "0000-00-00",
  senteiRyouyouKubun: r.senteiRyouyouKubun,
  ippanmei: r.ippanmei,
  ippanmeicode: r.ippanmeicode,
  choukiShuusaihinKanren: r.choukiShuusaihinKanren,
  ippanmeiShohouKasanKubun: r.ippanmeiShohouKasanKubun,
});

// ---------------------------------------------------------------------------
// CSV parsing
// ---------------------------------------------------------------------------

// Minimal RFC-4180 parser: handles quoted fields with embedded commas, quotes
// (escaped as "") and newlines. Skips blank lines (mirrors Python's csv.reader,
// which would otherwise produce a single empty field for a trailing newline).
const parseCsv = (text: string): string[][] => {
  const rows: string[][] = [];
  let field = "";
  let row: string[] = [];
  let inQuotes = false;
  let i = 0;

  const endField = (): void => {
    row.push(field);
    field = "";
  };
  const endRow = (): void => {
    endField();
    if (!(row.length === 1 && row[0] === "")) {
      rows.push(row);
    }
    row = [];
  };

  while (i < text.length) {
    const ch = text[i];
    if (inQuotes) {
      if (ch === '"') {
        if (text[i + 1] === '"') {
          field += '"';
          i += 2;
          continue;
        }
        inQuotes = false;
        i += 1;
        continue;
      }
      field += ch;
      i += 1;
      continue;
    }
    if (ch === '"') {
      inQuotes = true;
      i += 1;
      continue;
    }
    if (ch === ",") {
      endField();
      i += 1;
      continue;
    }
    if (ch === "\r") {
      // Treat CRLF / lone CR as a row terminator.
      endRow();
      if (text[i + 1] === "\n") {
        i += 2;
      } else {
        i += 1;
      }
      continue;
    }
    if (ch === "\n") {
      endRow();
      i += 1;
      continue;
    }
    field += ch;
    i += 1;
  }

  // Flush trailing field/row when the file does not end with a newline.
  if (field !== "" || row.length > 0) {
    endRow();
  }

  return rows;
};

const readCsv = (csvFileName: string): IyakuhinMasterRow[] => {
  // Decode as cp932 (not "shift-jis"): the DB columns are cp932, and the
  // "shift_jis" codec maps byte 0x8160 to U+301C (WAVE DASH) which cp932 cannot
  // store. cp932 maps it to U+FF5E (FULLWIDTH TILDE), matching the column.
  const buffer = fs.readFileSync(csvFileName);
  const text = iconv.decode(buffer, "cp932");
  return parseCsv(text).map(parseRow);
};

// ---------------------------------------------------------------------------
// Dates
// ---------------------------------------------------------------------------

const pad2 = (value: number): string => String(value).padStart(2, "0");

// Add `days` to a YYYY-MM-DD string and return YYYY-MM-DD. Uses UTC arithmetic
// (no toISOString) so there is no local-timezone drift.
const addDays = (dateStr: string, days: number): string => {
  const [y, m, d] = dateStr.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  dt.setUTCDate(dt.getUTCDate() + days);
  const yy = dt.getUTCFullYear();
  const mm = pad2(dt.getUTCMonth() + 1);
  const dd = pad2(dt.getUTCDate());
  return `${yy}-${mm}-${dd}`;
};

// ---------------------------------------------------------------------------
// DB
// ---------------------------------------------------------------------------

const insertIyakuhinMaster = async (
  conn: mysql.Connection,
  m: IyakuhinMaster,
): Promise<void> => {
  const sql = `
    insert into iyakuhin_master_arch
    (iyakuhincode, yakkacode, name, yomi, unit, yakka, madoku, kouhatsu,
    zaikei, valid_from, valid_upto, sentei_ryouyou_kubun, ippanmei,
    ippanmeicode, chouki_shuusaihin_kanren, ippanmei_shohou_kasan_kubun)
    values (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `;
  await conn.query(sql, [
    m.iyakuhincode,
    m.yakkacode,
    m.name,
    m.yomi,
    m.unit,
    m.yakka,
    m.madoku,
    m.kouhatsu,
    m.zaikei,
    m.validFrom,
    m.validUpto,
    m.senteiRyouyouKubun,
    m.ippanmei,
    m.ippanmeicode,
    m.choukiShuusaihinKanren,
    m.ippanmeiShohouKasanKubun,
  ]);
};

// ---------------------------------------------------------------------------
// CLI
// ---------------------------------------------------------------------------

interface CliArgs {
  envFile: string;
  csvFile: string;
  validFrom: string;
}

const parseArgs = (argv: string[]): CliArgs => {
  let envFile: string | undefined;
  const positional: string[] = [];
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (arg === "--env-file") {
      envFile = argv[i + 1];
      i += 1;
    } else if (arg.startsWith("--env-file=")) {
      envFile = arg.slice("--env-file=".length);
    } else {
      positional.push(arg);
    }
  }
  if (!envFile) {
    console.error(`Missing required option --env-file=<path>.\n${USAGE}`);
    process.exit(2);
  }
  if (positional.length < 2) {
    console.error(`Missing required arguments CSV-FILENAME and VALID-FROM.\n${USAGE}`);
    process.exit(2);
  }
  const [csvFile, validFrom] = positional;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(validFrom)) {
    console.error(
      `Invalid VALID-FROM '${validFrom}'. Expected YYYY-MM-DD.\n${USAGE}`,
    );
    process.exit(2);
  }
  return { envFile, csvFile, validFrom };
};

const loadEnvFile = (envFile: string): void => {
  const envPath = path.resolve(process.cwd(), envFile);
  if (!fs.existsSync(envPath)) {
    console.error(`Env file not found: ${envPath}`);
    process.exit(2);
  }
  const envText = fs.readFileSync(envPath, "utf8");
  for (const rawLine of envText.split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line || line.startsWith("#")) {
      continue;
    }
    const eq = line.indexOf("=");
    if (eq <= 0) {
      continue;
    }
    const key = line.slice(0, eq).trim();
    const value = line.slice(eq + 1).trim();
    // override=True in the Python load_dotenv: env-file wins over the inherited env.
    process.env[key] = value;
  }
};

const prompt = (question: string): Promise<string> => {
  const rl = readline.createInterface({
    input: process.stdin,
    output: process.stdout,
  });
  return new Promise((resolve) => {
    rl.question(question, (answer) => {
      rl.close();
      resolve(answer);
    });
  });
};

// ---------------------------------------------------------------------------
// Main
// ---------------------------------------------------------------------------

const run = async (): Promise<void> => {
  const args = parseArgs(process.argv.slice(2));
  loadEnvFile(args.envFile);

  const validFrom = args.validFrom;
  const validUpto = addDays(validFrom, -1);

  const dbHost = process.env.MYCLINIC_DB_HOST;
  const dbUser = process.env.MYCLINIC_DB_USER;
  const dbPass = process.env.MYCLINIC_DB_PASS;
  const dbPort = process.env.MYCLINIC_DB_PORT
    ? Number(process.env.MYCLINIC_DB_PORT)
    : 3306;
  const dbName = process.env.MYCLINIC_DB_NAME ?? "myclinic";

  if (!dbHost || !dbUser || !dbPass) {
    console.error(
      "Missing DB env vars. Need MYCLINIC_DB_HOST, MYCLINIC_DB_USER, MYCLINIC_DB_PASS.",
    );
    process.exit(1);
  }

  console.log(`DB-HOST:      ${dbHost}`);
  console.log(`CSV-FILENAME: ${args.csvFile}`);
  console.log(`VALID-FROM:   ${validFrom}`);
  const choice = await prompt("Proceed? (y/n): ");
  if (choice !== "y") {
    process.exit(0);
  }

  const csvRows = readCsv(args.csvFile);
  const masters = csvRows
    .filter((r) => r.henkouKubun !== 1 && r.henkouKubun !== 9)
    .map((r) => toMaster(r, validFrom))
    .filter((m) => m.yakka.length <= 10);
  console.log(`Read ${masters.length} masters from ${args.csvFile}`);

  const conn = await mysql.createConnection({
    host: dbHost,
    user: dbUser,
    password: dbPass,
    port: dbPort,
    database: dbName,
    charset: "utf8mb4",
    dateStrings: true,
  });

  try {
    await conn.beginTransaction();
    const [result] = await conn.query<ResultSetHeader>(
      "update iyakuhin_master_arch set valid_upto = ?" +
        " where valid_upto = '0000-00-00'",
      [validUpto],
    );
    console.log(
      `Closed ${result.affectedRows} current masters (valid_upto = ${validUpto}).`,
    );
    for (const m of masters) {
      await insertIyakuhinMaster(conn, m);
    }
    await conn.commit();
  } catch (error) {
    await conn.rollback();
    throw error;
  } finally {
    await conn.end();
  }
  console.log("Done.");
};

try {
  await run();
} catch (error) {
  const message = error instanceof Error ? error.message : String(error);
  console.error(`Update failed: ${message}`);
  process.exit(1);
}
