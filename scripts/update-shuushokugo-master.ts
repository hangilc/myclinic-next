#!/usr/bin/env node

// Full refresh of the 修飾語マスター (shuushokugo/disease-modifier master) in the database.
//
// Reads the official shuushokugo master CSV and reloads the entire
// `shuushokugo_master` table from it: all existing rows are deleted and the CSV
// rows are inserted, atomically in one transaction.
//
// Unlike the shinryou / iyakuhin / kizai / byoumei masters, `shuushokugo_master`
// has NO valid_from / valid_upto columns and no archival versioning (its primary
// key is shuushokugocode alone). There is therefore no VALID-FROM argument and no
// "close current masters" step — the table is simply replaced wholesale.
//
// Rows with 変更区分 1 (抹消) or 9 (廃止) are skipped.
//
// CSV layout (修飾語マスター, per マスターファイル仕様説明書-20241104.pdf §(2)):
//     col 1:  変更区分          (N1)   — 1=抹消, 9=廃止 are skipped
//     col 2:  マスター種別      (C1)   — "Z"
//     col 3:  修飾語コード      (N4)   → shuushokugocode
//     col 4:  予備              (N1)   — unused (present but empty)
//     col 5:  予備              (N3)   — unused (present but empty)
//     col 6:  修飾語名称桁数    (N2)
//     col 7:  修飾語名称        (漢字40, 20字) → name
//     col 8:  予備              (英数24) — unused
//     col 9:  修飾語カナ名称桁数 (N2)
//     col 10: 修飾語カナ名称    (英数カナ60) — unused
//   Only columns 1, 3 and 7 are used. The reserved (予備) fields at cols 4/5/8
//   are emitted as empty columns in the CSV — they shift the positions but are
//   not absent. The varchar(40) `name` column matches the 40-byte 修飾語名称.
//
// Usage (from repo root):
//   npx tsx scripts/update-shuushokugo-master.ts --env-file=<path> <CSV-FILENAME>
//
// --env-file is required and supplies DB connection settings
// (MYCLINIC_DB_HOST / _USER / _PASS / _PORT / _NAME).
//
// Example:
//   npx tsx scripts/update-shuushokugo-master.ts --env-file=.env.prod master.csv
//
// Companion to update-shinryou-master.ts / update-iyakuhin-master.ts /
// update-kizai-master.ts / update-byoumei-master.ts.

import fs from "node:fs";
import path from "node:path";
import readline from "node:readline";
import iconv from "iconv-lite";
import mysql from "mysql2/promise";
import type { ResultSetHeader } from "mysql2";

const USAGE =
  "Usage: npx tsx scripts/update-shuushokugo-master.ts --env-file=<path> <CSV-FILENAME>";

// ---------------------------------------------------------------------------
// Domain model (matches src/lib/models/disease-adj.ts shuushokugocode)
// ---------------------------------------------------------------------------

interface ShuushokugoMaster {
  shuushokugocode: number;
  name: string;
}

interface ShuushokugoMasterShort {
  henkouKubun: number; // 変更区分 (col 1)
  shuushokugocode: number; // 修飾語コード (col 3)
  name: string; // 修飾語名称 (col 7)
}

// ---------------------------------------------------------------------------
// CSV row helpers (1-indexed to mirror the sibling master scripts)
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

const parseShort = (row: string[]): ShuushokugoMasterShort => ({
  henkouKubun: intItem(row, 1),
  shuushokugocode: intItem(row, 3),
  name: strItem(row, 7),
});

const toMaster = (short: ShuushokugoMasterShort): ShuushokugoMaster => ({
  shuushokugocode: short.shuushokugocode,
  name: short.name,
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

const readCsv = (csvFileName: string): ShuushokugoMasterShort[] => {
  // Decode as cp932 (not "shift-jis"): the DB columns are cp932, and the
  // "shift_jis" codec maps byte 0x8160 to U+301C (WAVE DASH) which cp932 cannot
  // store. cp932 maps it to U+FF5E (FULLWIDTH TILDE), matching the column.
  const buffer = fs.readFileSync(csvFileName);
  const text = iconv.decode(buffer, "cp932");
  return parseCsv(text).map(parseShort);
};

// ---------------------------------------------------------------------------
// DB
// ---------------------------------------------------------------------------

const insertShuushokugoMaster = async (
  conn: mysql.Connection,
  m: ShuushokugoMaster,
): Promise<void> => {
  const sql = `
    insert into shuushokugo_master
    (shuushokugocode, name)
    values (?, ?)
  `;
  await conn.query(sql, [m.shuushokugocode, m.name]);
};

// ---------------------------------------------------------------------------
// CLI
// ---------------------------------------------------------------------------

interface CliArgs {
  envFile: string;
  csvFile: string;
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
  if (positional.length < 1) {
    console.error(`Missing required argument CSV-FILENAME.\n${USAGE}`);
    process.exit(2);
  }
  return { envFile, csvFile: positional[0] };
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
    // override semantics: env-file wins over the inherited environment.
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
  console.log("This replaces ALL rows in shuushokugo_master (no versioning).");
  const choice = await prompt("Proceed? (y/n): ");
  if (choice !== "y") {
    process.exit(0);
  }

  const csvMasters = readCsv(args.csvFile).filter(
    (c) => c.henkouKubun !== 1 && c.henkouKubun !== 9,
  );
  const masters = csvMasters.map(toMaster);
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
      "delete from shuushokugo_master",
    );
    console.log(`Deleted ${result.affectedRows} existing masters.`);
    for (const m of masters) {
      await insertShuushokugoMaster(conn, m);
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
