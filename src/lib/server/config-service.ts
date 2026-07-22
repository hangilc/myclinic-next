import type {
  Pool,
  PoolConnection,
  ResultSetHeader,
  RowDataPacket
} from "mysql2/promise";

import { getMysqlPool, queryRows, type Queryable } from "@/lib/server/database";

interface ConfigNameRow extends RowDataPacket {
  name: string;
}

interface ConfigValueRow extends RowDataPacket {
  content: unknown;
}

export async function listConfigKeys(): Promise<string[]> {
  const pool = getMysqlPool();
  const rows = await queryRows<ConfigNameRow>(
    pool,
    `SELECT DISTINCT name FROM configs ORDER BY name`,
    []
  );
  return rows.map((row) => row.name);
}

export async function getConfigValue(name: string): Promise<unknown> {
  const pool = getMysqlPool();
  const rows = await queryRows<ConfigValueRow>(
    pool,
    `SELECT content FROM configs WHERE name = ? LIMIT 1`,
    [name]
  );
  if (rows.length === 0) {
    return null;
  }
  const raw = rows[0].content;
  if (raw == null) {
    return null;
  }
  // mysql2 auto-parses JSON columns, so raw may already be the parsed value
  return raw;
}

export async function setConfigValue(
  name: string,
  rawContent: string,
  conn: PoolConnection
): Promise<void> {
  await conn.query<ResultSetHeader>(
    `
      INSERT INTO configs (name, content)
      VALUES (?, ?)
      ON DUPLICATE KEY UPDATE content = VALUES(content)
    `,
    [name, rawContent]
  );
}
