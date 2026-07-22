#!/usr/bin/env node

import fs from "node:fs";
import path from "node:path";
import mysql from "mysql2/promise";
import type { ResultSetHeader } from "mysql2";

const CONFIG_KEY = "shinryou-regular-names";

const seedValue = [
  {
    validFrom: "2025-01-01",
    data: {
      left: [
        { label: "初診", name: "初診料" },
        { label: "再診", name: "再診料" },
        "医療情報取得加算（初診）",
        "医療情報取得加算（再診）",
        {
          label: "医療ＤＸ推進２（初診）",
          name: "医療ＤＸ推進体制整備加算２（初診）",
        },
        {
          label: "医療ＤＸ推進３（初診）",
          name: "医療ＤＸ推進体制整備加算３（初診）",
        },
        "外来管理加算",
        "生活習慣病管理料２",
        {
          label: "外来データ提出加算",
          name: "外来データ提出加算（生活習慣病管理料１・２）",
        },
        { label: "特定疾患管理", name: "特定疾患療養管理料（診療所）" },
        "---",
        { label: "尿便検査判断料", name: "尿・糞便等検査判断料" },
        { label: "血液検査判断料", name: "血液学的検査判断料" },
        { label: "生化Ⅰ判断料", name: "生化学的検査（１）判断料" },
        { label: "生化Ⅱ判断料", name: "生化学的検査（２）判断料" },
        { label: "免疫検査判断料", name: "免疫学的検査判断料" },
        { label: "微生物検査判断料", name: "微生物学的検査判断料" },
        { label: "静脈採血", name: "Ｂ－Ｖ" },
      ],
      right: [
        "尿一般",
        { label: "便潜血", name: "糞便中ヘモグロビン" },
        "---",
        { label: "処方箋料", name: "処方箋料（リフィル以外・その他）" },
        {
          label: "処方箋料（７剤以上）",
          name: "処方箋料（リフィル以外・７種類以上内服薬）",
        },
        {
          label: "処方箋料（向精神薬長期）",
          name: "処方箋料（リフィル以外・向精神薬長期処方）",
        },
        "特定疾患処方管理加算（処方箋料）",
        "一般名処方加算２（処方箋料）",
        "一般名処方加算１（処方箋料）",
      ],
      bottom: [
        { label: "心電図", name: "ＥＣＧ１２" },
        {
          label: "骨塩定量",
          conduct: {
            kind: { Gazou: true },
            labelOption: "骨塩定量に使用",
            shinryou: ["骨塩定量検査（ＭＤ法、ＳＥＸＡ法等）"],
            drug: [],
            kizai: [{ name: "四ツ切", amount: 1 }],
          },
        },
      ],
    },
  },
];

const envPathPrimary = path.resolve(process.cwd(), ".env/development");
const envPathFallback = path.resolve(process.cwd(), ".env.development");

const loadEnvFile = (): void => {
  const envPath = fs.existsSync(envPathPrimary) ? envPathPrimary : envPathFallback;
  if (!fs.existsSync(envPath)) {
    return;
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

loadEnvFile();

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
    const content = JSON.stringify(seedValue);
    const [result] = await conn.query<ResultSetHeader>(
      `INSERT INTO configs (name, content)
       VALUES (?, ?)
       ON DUPLICATE KEY UPDATE content = VALUES(content)`,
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
  console.error(`Seed failed: ${message}`);
  process.exit(1);
}
