#!/usr/bin/env node

// Full refresh of the 診療行為マスター (shinryou/procedure master) in the database.
//
// Reads the official shinryou master CSV, converts every row to a master record
// effective from VALID-FROM, then closes off all currently active masters
// (valid_upto set to the day before VALID-FROM) and inserts the new records into
// the `shinryoukoui_master_arch` table.
//
// Rows with 変更区分 1 (抹消) or 9 (廃止) are skipped.
//
// Usage (from repo root):
//   npx tsx scripts/update-shinryou-master.ts --env-file=<path> <CSV-FILENAME> <VALID-FROM>
//
// --env-file is required and supplies DB connection settings
// (MYCLINIC_DB_HOST / _USER / _PASS / _PORT / _NAME).
// VALID-FROM is YYYY-MM-DD.
//
// Example:
//   npx tsx scripts/update-shinryou-master.ts --env-file=.env.prod master.csv 2026-06-01
//
// Ported from myclinic-python/update-shinryou-master.py.

import fs from "node:fs";
import path from "node:path";
import readline from "node:readline";
import iconv from "iconv-lite";
import mysql from "mysql2/promise";
import type { ResultSetHeader } from "mysql2";

const USAGE =
  "Usage: npx tsx scripts/update-shinryou-master.ts --env-file=<path> <CSV-FILENAME> <VALID-FROM (YYYY-MM-DD)>";

// ---------------------------------------------------------------------------
// Domain model
// ---------------------------------------------------------------------------

interface ShinryouMaster {
  shinryoucode: number;
  name: string;
  tensuu: string;
  tensuuShikibetsu: string;
  shuukeisaki: string;
  houkatsukensa: string;
  oushinkubun: string;
  kensagroup: string;
  validFrom: string;
  validUpto: string | null;
  chuukasan: number | null;
  chuukasanOrder: string | null;
}

// The subset of the 131-column shinryou master CSV that feeds a master record.
// (The Python ShinryouMasterCSV parses every column; only these are used.)
interface ShinryouMasterShort {
  henkouKubun: number; // 変更区分 (col 1)
  shinryoucode: number; // 診療行為コード (col 3)
  name: string; // 診療行為省略名称_省略漢字名称 (col 5)
  tensuu: string; // 新又は現点数_新又は現点数 (col 12)
  tensuuShikibetsu: string; // 新又は現点数_点数識別 (col 11)
  shuukeisaki: string; // 点数欄集計先識別_入院外 (col 15)
  houkatsukensa: string; // 包括対象検査 (col 16)
  oushinkubun: string; // 往診区分 (constant "0")
  kensagroup: string; // 検査等実施判断グループ区分 (col 51)
  chuukasan: number; // 注加算_注加算コード (col 38)
  chuukasanOrder: string; // 注加算_注加算通番 (col 39)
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

const pad2 = (value: number): string => String(value).padStart(2, "0");

const parseShort = (row: string[]): ShinryouMasterShort => ({
  henkouKubun: intItem(row, 1),
  shinryoucode: intItem(row, 3),
  name: strItem(row, 5),
  tensuu: strItem(row, 12),
  tensuuShikibetsu: String(intItem(row, 11)),
  shuukeisaki: String(intItem(row, 15)),
  houkatsukensa: pad2(intItem(row, 16)),
  oushinkubun: "0",
  kensagroup: pad2(intItem(row, 51)),
  chuukasan: intItem(row, 38),
  chuukasanOrder: strItem(row, 39),
});

const toMaster = (
  short: ShinryouMasterShort,
  validFrom: string,
): ShinryouMaster => ({
  shinryoucode: short.shinryoucode,
  name: short.name,
  tensuu: short.tensuu,
  tensuuShikibetsu: short.tensuuShikibetsu,
  shuukeisaki: short.shuukeisaki,
  houkatsukensa: short.houkatsukensa,
  oushinkubun: short.oushinkubun,
  kensagroup: short.kensagroup,
  validFrom,
  validUpto: null,
  chuukasan: short.chuukasan,
  chuukasanOrder: short.chuukasanOrder,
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

const readCsv = (csvFileName: string): ShinryouMasterShort[] => {
  // Decode as cp932 (not "shift-jis"): the DB columns are cp932, and the
  // "shift_jis" codec maps byte 0x8160 to U+301C (WAVE DASH) which cp932 cannot
  // store. cp932 maps it to U+FF5E (FULLWIDTH TILDE), matching the column.
  const buffer = fs.readFileSync(csvFileName);
  const text = iconv.decode(buffer, "cp932");
  return parseCsv(text).map(parseShort);
};

// ---------------------------------------------------------------------------
// Dates
// ---------------------------------------------------------------------------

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

const dbValidUpto = (value: string | null): string =>
  value === null ? "0000-00-00" : value;

// ---------------------------------------------------------------------------
// DB
// ---------------------------------------------------------------------------

const insertShinryouMaster = async (
  conn: mysql.Connection,
  m: ShinryouMaster,
): Promise<void> => {
  const sql = `
    insert into shinryoukoui_master_arch
    (shinryoucode, name, tensuu, tensuu_shikibetsu, shuukeisaki,
    houkatsukensa, oushinkubun, kensagroup, valid_from, valid_upto, chuukasan,
    chuukasan_order)
    values (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `;
  await conn.query(sql, [
    m.shinryoucode,
    m.name,
    m.tensuu,
    m.tensuuShikibetsu,
    m.shuukeisaki,
    m.houkatsukensa,
    m.oushinkubun,
    m.kensagroup,
    m.validFrom,
    dbValidUpto(m.validUpto),
    m.chuukasan,
    m.chuukasanOrder,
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

  let csvMasters = readCsv(args.csvFile);
  csvMasters = csvMasters.filter(
    (c) => c.henkouKubun !== 1 && c.henkouKubun !== 9,
  );
  const masters = csvMasters.map((c) => toMaster(c, validFrom));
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
      "update shinryoukoui_master_arch set valid_upto = ?" +
        " where valid_upto = '0000-00-00'",
      [validUpto],
    );
    console.log(
      `Closed ${result.affectedRows} current masters (valid_upto = ${validUpto}).`,
    );
    for (const m of masters) {
      await insertShinryouMaster(conn, m);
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
