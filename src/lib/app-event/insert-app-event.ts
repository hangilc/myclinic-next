import type { Pool, PoolConnection, ResultSetHeader } from "mysql2/promise";

type Queryable = Pool | PoolConnection;

export async function insertAppEvent(
  db: Queryable,
  model: string,
  kind: string,
  data: unknown
): Promise<number> {
  const [result] = await (db as Pool).query<ResultSetHeader>(
    `INSERT INTO app_event (created_at, model, kind, data) VALUES (NOW(), ?, ?, ?)`,
    [model, kind, JSON.stringify(data)]
  );
  return Number(result.insertId);
}
