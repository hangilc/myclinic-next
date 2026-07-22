#!/usr/bin/env node

/**
 * Initial setup script for a fresh myclinic database.
 *
 * Seeds the 'shinryou-regular-names' config row, which defines the default
 * layout (left/right/bottom groups) of regularly-used shinryou (medical
 * procedure) shortcuts shown in the exam UI. The seed is idempotent: if the
 * config already exists it is left unchanged.
 *
 * DB connection settings are read from an env file passed via --env-file.
 *
 * Usage:
 *   npx tsx scripts/initial-setup.ts --env-file <path>
 *
 * Example:
 *   npx tsx scripts/initial-setup.ts --env-file .env.development
 *
 * Run with --help for full usage details.
 */

import fs from "node:fs";
import path from "node:path";
import mysql from "mysql2/promise";
import type { ResultSetHeader, RowDataPacket } from "mysql2";

const CONFIG_KEY = "shinryou-regular-names";

const seedValue = [
  {
    data: {
      left: [
        { name: "初診料", label: "初診" },
        {
          name: "物価対応料１（外来・在宅物価対応料）（初診時）イ",
          label: "初診料（物価対策）",
        },
        {
          name: "電子的診療情報連携体制整備加算２（初診）",
          label: "情報連携（初診）",
        },
        { name: "再診料", label: "再診" },
        {
          name: "物価対応料１（外来・在宅物価対応料）（再診時等）ロ",
          label: "再診料（物価対策）",
        },
        {
          name: "電子的診療情報連携体制整備加算（再診）",
          label: "情報連携（再診）",
        },
        "外来管理加算",
        "生活習慣病管理料２",
        {
          name: "充実管理加算１（生活習慣病管理料２）（脂質異常症）",
          label: "充実管理加算１（脂質異常症）",
        },
        {
          name: "充実管理加算１（生活習慣病管理料２）（高血圧症）",
          label: "充実管理加算１（高血圧症）",
        },
        {
          name: "充実管理加算１（生活習慣病管理料２）（糖尿病）",
          label: "充実管理加算１（糖尿病）",
        },
        {
          name: "特定疾患療養管理料（診療所）",
          label: "特定疾患管理",
        },
        "---",
        { name: "尿・糞便等検査判断料", label: "尿便検査判断料" },
        { name: "血液学的検査判断料", label: "血液検査判断料" },
        { name: "生化学的検査（１）判断料", label: "生化Ⅰ判断料" },
        { name: "生化学的検査（２）判断料", label: "生化Ⅱ判断料" },
        { name: "免疫学的検査判断料", label: "免疫検査判断料" },
        { name: "微生物学的検査判断料", label: "微生物検査判断料" },
        { name: "Ｂ－Ｖ", label: "静脈採血" },
      ],
      right: [
        "尿一般",
        { name: "糞便中ヘモグロビン", label: "便潜血" },
        "---",
        { name: "処方箋料（リフィル以外・その他）", label: "処方箋料" },
        {
          name: "処方箋料（リフィル以外・７種類以上内服薬）",
          label: "処方箋料（７剤以上）",
        },
        {
          name: "処方箋料（リフィル以外・向精神薬長期処方）",
          label: "処方箋料（向精神薬長期）",
        },
        "特定疾患処方管理加算（処方箋料）",
        "一般名処方加算２（処方箋料）",
        "一般名処方加算１（処方箋料）",
      ],
      bottom: [
        { name: "ＥＣＧ１２", label: "心電図" },
        {
          label: "骨塩定量",
          conduct: {
            drug: [],
            kind: { Gazou: true },
            kizai: [{ name: "四ツ切", amount: 1 }],
            shinryou: ["骨塩定量検査（ＭＤ法、ＳＥＸＡ法等）"],
            labelOption: "骨塩定量に使用",
          },
        },
      ],
    },
    validFrom: "2026-06-01",
  },
];

const printHelp = (): void => {
  console.log(`Usage: npx tsx scripts/initial-setup.ts --env-file <path>

Seeds the '${CONFIG_KEY}' config row into the myclinic database if it does
not already exist. Existing config is left unchanged.

Example:
  npx tsx scripts/initial-setup.ts --env-file .env.development

Options:
  --env-file <path>   Path to an env file with DB connection settings (required).
                      Reads MYCLINIC_DB_HOST, MYCLINIC_DB_USER, MYCLINIC_DB_PASS
                      (required), and MYCLINIC_DB_PORT (default 3306),
                      MYCLINIC_DB_NAME (default 'myclinic') if present.
                      Existing process env vars take precedence over the file.
  -h, --help          Show this help message and exit.`);
};

const maybePrintHelp = (): void => {
  const args = process.argv.slice(2);
  if (args.includes("--help") || args.includes("-h")) {
    printHelp();
    process.exit(0);
  }
};

const parseEnvFileArg = (): string => {
  const args = process.argv.slice(2);
  for (let i = 0; i < args.length; i += 1) {
    const arg = args[i];
    if (arg === "--env-file") {
      const value = args[i + 1];
      if (!value) {
        console.error("Missing value for --env-file.");
        process.exit(1);
      }
      return value;
    }
    if (arg.startsWith("--env-file=")) {
      return arg.slice("--env-file=".length);
    }
  }
  console.error("Missing required argument: --env-file <path>");
  process.exit(1);
};

// Expand ${VAR} / ${VAR:-default} references against process.env (which, while
// loading, already holds earlier lines of the same file plus the shell env).
// Mirrors docker compose's env-file interpolation so the same files work here.
const expandEnvRefs = (raw: string): string =>
  raw.replace(
    /\$\{([A-Za-z_][A-Za-z0-9_]*)(?::-([^}]*))?\}/g,
    (_match, name, fallback) => process.env[name] ?? fallback ?? "",
  );

const loadEnvFile = (envFileArg: string): void => {
  const envPath = path.resolve(process.cwd(), envFileArg);
  if (!fs.existsSync(envPath)) {
    console.error(`Env file not found: ${envPath}`);
    process.exit(1);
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
    const value = expandEnvRefs(line.slice(eq + 1).trim());
    if (!(key in process.env)) {
      process.env[key] = value;
    }
  }
};

maybePrintHelp();

loadEnvFile(parseEnvFileArg());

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
    const [existing] = await conn.query<RowDataPacket[]>(
      `SELECT 1 FROM configs WHERE name = ? LIMIT 1`,
      [CONFIG_KEY],
    );
    if (existing.length > 0) {
      console.log(`Config '${CONFIG_KEY}' already exists; leaving it unchanged.`);
      return;
    }

    const content = JSON.stringify(seedValue);
    const [result] = await conn.query<ResultSetHeader>(
      `INSERT INTO configs (name, content) VALUES (?, ?)`,
      [CONFIG_KEY, content],
    );
    console.log(
      `Seeded config '${CONFIG_KEY}' (affectedRows=${result.affectedRows}).`,
    );
  } finally {
    await conn.end();
  }
};

try {
  await run();
} catch (error) {
  const message = error instanceof Error ? error.message : String(error);
  console.error(`Setup failed: ${message}`);
  process.exit(1);
}
