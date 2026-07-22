#!/usr/bin/env node

// Verifies every name referenced by the `shinryou-regular-names` config
// (effective at CHECK-DATE) exists in its corresponding master table
// (shinryoukoui / iyakuhin / tokuteikizai) and is valid at CHECK-DATE.
//
// Usage (from repo root):
//   npx tsx scripts/check-regular-names.ts --env-file=<path> <CHECK-DATE>
//
// --env-file is required. Loads DB credentials
// (MYCLINIC_DB_HOST / _USER / _PASS / _PORT / _NAME) from the given file.
// CHECK-DATE is required (YYYY-MM-DD): selects the effective config entry
// (most-recent validFrom <= CHECK-DATE) and bounds the master-table validity
// check (valid_from <= CHECK-DATE AND (valid_upto = '0000-00-00' OR
// CHECK-DATE <= valid_upto)).
// Exits non-zero when any referenced name is missing.

import fs from "node:fs";
import path from "node:path";
import mysql from "mysql2/promise";
import type { RowDataPacket } from "mysql2";
import type {
  RegularName,
  RegularNamesSet,
} from "../src/components/practice/exam/record/shinryou/regular-names";

const CONFIG_KEY = "shinryou-regular-names";

interface ConductLike {
  shinryou?: unknown;
  drug?: unknown;
  kizai?: unknown;
}

interface MissingEntry {
  kind: "name" | "conduct.shinryou" | "conduct.drug" | "conduct.kizai";
  path: string;
  name: string;
  table: string;
}

interface UnsupportedEntry {
  kind: "conduct.shinryou" | "conduct.drug" | "conduct.kizai";
  path: string;
  value: string;
}

interface CountRow extends RowDataPacket {
  cnt: number;
}

interface ConfigRow extends RowDataPacket {
  content: string | object | null;
}

interface RegularNamesEntry {
  validFrom: string;
  data: RegularNamesSet;
}

interface CliArgs {
  envFile: string;
  checkDate: string;
}

const USAGE =
  "Usage: npx tsx scripts/check-regular-names.ts --env-file=<path> <CHECK-DATE (YYYY-MM-DD)>";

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
  if (positional.length === 0) {
    console.error(`Missing required argument CHECK-DATE.\n${USAGE}`);
    process.exit(2);
  }
  const checkDate = positional[0];
  if (!/^\d{4}-\d{2}-\d{2}$/.test(checkDate)) {
    console.error(
      `Invalid CHECK-DATE '${checkDate}'. Expected YYYY-MM-DD.\n${USAGE}`,
    );
    process.exit(2);
  }
  return { envFile, checkDate };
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
    if (!(key in process.env)) {
      process.env[key] = value;
    }
  }
};

const cliArgs = parseArgs(process.argv.slice(2));
loadEnvFile(cliArgs.envFile);
const CHECK_DATE = cliArgs.checkDate;

const dbHost = process.env.MYCLINIC_DB_HOST;
const dbUser = process.env.MYCLINIC_DB_USER;
const dbPass = process.env.MYCLINIC_DB_PASS;
const dbPort = process.env.MYCLINIC_DB_PORT
  ? Number(process.env.MYCLINIC_DB_PORT)
  : 3306;
const dbName = process.env.MYCLINIC_DB_NAME ?? "myclinic";

if (!dbHost || !dbUser || !dbPass) {
  console.error(
    "Missing DB env vars. Need MYCLINIC_DB_HOST, MYCLINIC_DB_USER, MYCLINIC_DB_PASS."
  );
  process.exit(1);
}

const sections: Array<"left" | "right" | "bottom"> = ["left", "right", "bottom"];

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null;

const hasNameField = (item: RegularName): item is { label: string; name: string } =>
  isRecord(item) && "name" in item && typeof item.name === "string";

const hasConductField = (
  item: RegularName
): item is Extract<RegularName, { conduct: unknown }> =>
  isRecord(item) && "conduct" in item && isRecord(item.conduct);

const getNameLikeValue = (value: unknown): string | null => {
  if (typeof value === "string") {
    return value;
  }
  if (isRecord(value) && typeof value.name === "string") {
    return value.name;
  }
  return null;
};

const isRegularNamesSet = (value: unknown): value is RegularNamesSet => {
  if (!isRecord(value)) {
    return false;
  }
  return (
    Array.isArray(value.left) &&
    Array.isArray(value.right) &&
    Array.isArray(value.bottom)
  );
};

const parseSeries = (raw: unknown): RegularNamesEntry[] => {
  if (!Array.isArray(raw)) {
    throw new Error(
      `Config '${CONFIG_KEY}' must be an array; got ${typeof raw}.`
    );
  }
  return raw.map((entry, i) => {
    if (!isRecord(entry)) {
      throw new Error(`Entry [${i}] is not an object.`);
    }
    if (typeof entry.validFrom !== "string") {
      throw new Error(`Entry [${i}] is missing string field 'validFrom'.`);
    }
    if (!isRegularNamesSet(entry.data)) {
      throw new Error(
        `Entry [${i}].data does not match RegularNamesSet shape (left/right/bottom arrays).`
      );
    }
    return { validFrom: entry.validFrom, data: entry.data };
  });
};

const loadSeries = async (
  conn: mysql.Connection
): Promise<RegularNamesEntry[]> => {
  const [rows] = await conn.query<ConfigRow[]>(
    `SELECT content FROM configs WHERE name = ? LIMIT 1`,
    [CONFIG_KEY]
  );
  if (rows.length === 0 || rows[0].content == null) {
    return [];
  }
  const raw = rows[0].content;
  // mysql2 typically auto-parses JSON columns; fall back to JSON.parse for text.
  const value = typeof raw === "string" ? JSON.parse(raw) : raw;
  return parseSeries(value);
};

const run = async (): Promise<void> => {
  const conn = await mysql.createConnection({
    host: dbHost,
    user: dbUser,
    password: dbPass,
    port: dbPort,
    database: dbName,
    charset: "utf8mb4",
  });

  try {
    const series = await loadSeries(conn);

    if (series.length === 0) {
      console.log(
        `No entries found in config '${CONFIG_KEY}'. Nothing to check.`
      );
      return;
    }

    const effectiveIndex = series.findIndex(
      (entry) => entry.validFrom <= CHECK_DATE
    );
    if (effectiveIndex < 0) {
      console.log(
        `No config entry effective at ${CHECK_DATE} (earliest validFrom is ${series[series.length - 1].validFrom}). Nothing to check.`
      );
      return;
    }
    const effective = series[effectiveIndex];
    const entryPath = `entry[${effectiveIndex}](${effective.validFrom})`;
    console.log(
      `Checking against config entry ${entryPath} at CHECK-DATE=${CHECK_DATE}.`
    );

    const checkedShinryouNames: string[] = [];
    const checkedDrugNames: string[] = [];
    const checkedKizaiNames: string[] = [];
    const unsupported: UnsupportedEntry[] = [];

    for (const section of sections) {
      for (const [itemIndex, item] of effective.data[section].entries()) {
        const basePath = `${entryPath}.${section}[${itemIndex}]`;
        if (hasNameField(item)) {
          checkedShinryouNames.push(item.name);
        }
        if (hasConductField(item)) {
          const conduct = item.conduct as unknown as ConductLike;

          if (Array.isArray(conduct.shinryou)) {
            for (const [i, sh] of conduct.shinryou.entries()) {
              if (typeof sh === "string") {
                checkedShinryouNames.push(sh);
              } else {
                unsupported.push({
                  kind: "conduct.shinryou",
                  path: `${basePath}.conduct.shinryou[${i}]`,
                  value: JSON.stringify(sh),
                });
              }
            }
          }

          if (Array.isArray(conduct.drug)) {
            for (const [i, dr] of conduct.drug.entries()) {
              const name = getNameLikeValue(dr);
              if (name) {
                checkedDrugNames.push(name);
              } else {
                unsupported.push({
                  kind: "conduct.drug",
                  path: `${basePath}.conduct.drug[${i}]`,
                  value: JSON.stringify(dr),
                });
              }
            }
          }

          if (Array.isArray(conduct.kizai)) {
            for (const [i, kz] of conduct.kizai.entries()) {
              const name = getNameLikeValue(kz);
              if (name) {
                checkedKizaiNames.push(name);
              } else {
                unsupported.push({
                  kind: "conduct.kizai",
                  path: `${basePath}.conduct.kizai[${i}]`,
                  value: JSON.stringify(kz),
                });
              }
            }
          }
        }
      }
    }

    console.log("Checked shinryou names:");
    for (const name of checkedShinryouNames) {
      console.log(`  ${name}`);
    }
    console.log("Checked drug names:");
    for (const name of checkedDrugNames) {
      console.log(`  ${name}`);
    }
    console.log("Checked kizai names:");
    for (const name of checkedKizaiNames) {
      console.log(`  ${name}`);
    }

    const missing: MissingEntry[] = [];
    let checkedCount = 0;
    const countCache = new Map<string, number>();

    const checkNameCount = async (
      table: string,
      name: string
    ): Promise<number> => {
      const key = `${table} ${name}`;
      const cached = countCache.get(key);
      if (cached !== undefined) {
        return cached;
      }
      const [rows] = await conn.query<CountRow[]>(
        `SELECT COUNT(*) AS cnt
         FROM ${table}
         WHERE name = ?
           AND valid_from <= DATE(?)
           AND (valid_upto = '0000-00-00' OR DATE(?) <= valid_upto)`,
        [name, CHECK_DATE, CHECK_DATE]
      );
      const cnt = rows[0]?.cnt ?? 0;
      countCache.set(key, cnt);
      return cnt;
    };

    for (const section of sections) {
      for (const [itemIndex, item] of effective.data[section].entries()) {
        const basePath = `${entryPath}.${section}[${itemIndex}]`;

        if (hasNameField(item)) {
          checkedCount += 1;
          const cnt = await checkNameCount(
            "shinryoukoui_master_arch",
            item.name
          );
          if (cnt < 1) {
            missing.push({
              kind: "name",
              path: `${basePath}.name`,
              name: item.name,
              table: "shinryoukoui_master_arch",
            });
          }
        }

        if (hasConductField(item)) {
          const conduct = item.conduct as unknown as ConductLike;

          if (Array.isArray(conduct.shinryou)) {
            for (const [i, sh] of conduct.shinryou.entries()) {
              if (typeof sh !== "string") {
                continue;
              }
              checkedCount += 1;
              const cnt = await checkNameCount(
                "shinryoukoui_master_arch",
                sh
              );
              if (cnt < 1) {
                missing.push({
                  kind: "conduct.shinryou",
                  path: `${basePath}.conduct.shinryou[${i}]`,
                  name: sh,
                  table: "shinryoukoui_master_arch",
                });
              }
            }
          }

          if (Array.isArray(conduct.drug)) {
            for (const [i, dr] of conduct.drug.entries()) {
              const name = getNameLikeValue(dr);
              if (!name) {
                continue;
              }
              checkedCount += 1;
              const cnt = await checkNameCount("iyakuhin_master_arch", name);
              if (cnt < 1) {
                missing.push({
                  kind: "conduct.drug",
                  path: `${basePath}.conduct.drug[${i}]`,
                  name,
                  table: "iyakuhin_master_arch",
                });
              }
            }
          }

          if (Array.isArray(conduct.kizai)) {
            for (const [i, kz] of conduct.kizai.entries()) {
              const name = getNameLikeValue(kz);
              if (!name) {
                continue;
              }
              checkedCount += 1;
              const cnt = await checkNameCount(
                "tokuteikizai_master_arch",
                name
              );
              if (cnt < 1) {
                missing.push({
                  kind: "conduct.kizai",
                  path: `${basePath}.conduct.kizai[${i}]`,
                  name,
                  table: "tokuteikizai_master_arch",
                });
              }
            }
          }
        }
      }
    }

    console.log(`Checked entries: ${checkedCount}`);
    if (unsupported.length > 0) {
      console.log("Unsupported conduct entries (no name value available):");
      for (const row of unsupported) {
        console.log(`  ${row.path} = ${row.value}`);
      }
    }

    if (missing.length === 0) {
      console.log(
        `OK: all checked names exist in their target master tables and are valid at ${CHECK_DATE}.`
      );
      return;
    }

    console.log("Missing names:");
    for (const row of missing) {
      console.log(
        `  ${row.path}: ${row.name} (table=${row.table}, kind=${row.kind})`
      );
    }
    process.exitCode = 1;
  } finally {
    await conn.end();
  }
};

try {
  await run();
} catch (error) {
  const message = error instanceof Error ? error.message : String(error);
  console.error(`Check failed: ${message}`);
  process.exit(1);
}
