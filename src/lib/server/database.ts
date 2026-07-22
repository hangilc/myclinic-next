import mysql, {
  type Pool,
  type PoolConnection,
  type RowDataPacket
} from "mysql2/promise";

type GlobalWithPool = typeof globalThis & {
  _myclinicMysqlPool?: Pool;
};

function requireEnv(name: string): string {
  const value = process.env[name];
  if (!value) {
    throw new Error(`Environment variable ${name} is required`);
  }
  return value;
}

function createPool(): Pool {
  const host = requireEnv("MYCLINIC_DB_HOST");
  const user = requireEnv("MYCLINIC_DB_USER");
  const password = requireEnv("MYCLINIC_DB_PASS");
  const database = process.env.MYCLINIC_DB_NAME ?? "myclinic";
  const port = process.env.MYCLINIC_DB_PORT
    ? Number(process.env.MYCLINIC_DB_PORT)
    : 3306;
  const connectionLimit = process.env.MYCLINIC_DB_POOL_SIZE
    ? Number(process.env.MYCLINIC_DB_POOL_SIZE)
    : 10;

  return mysql.createPool({
    host,
    user,
    password,
    database,
    port,
    waitForConnections: true,
    connectionLimit,
    timezone: "+09:00",
    dateStrings: true,
    enableKeepAlive: true,
    keepAliveInitialDelay: 10000,
  });
}

export function getMysqlPool(): Pool {
  const globalScope = globalThis as GlobalWithPool;
  if (!globalScope._myclinicMysqlPool) {
    globalScope._myclinicMysqlPool = createPool();
  }
  return globalScope._myclinicMysqlPool;
}

export async function withTransaction<T>(
  handler: (conn: PoolConnection) => Promise<T>
): Promise<T> {
  const pool = getMysqlPool();
  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();
    const result = await handler(conn);
    await conn.commit();
    return result;
  } catch (error) {
    await conn.rollback();
    throw error;
  } finally {
    conn.release();
  }
}

/**
 * Anything a single SQL statement can run on.
 *
 * Server-layer convention:
 * - Read helpers accept `db: Queryable = getMysqlPool()` — cheap standalone
 *   reads on the pool, but callers may pass a transaction `conn` to read
 *   uncommitted rows inside an ongoing transaction.
 * - Mutation helpers require `conn: PoolConnection` — the caller opens the
 *   transaction (via `withTransaction`) and owns commit/rollback, so a write
 *   and its follow-up (e.g. `insertAppEvent`) commit or roll back together.
 *
 * Only `PoolConnection` can `beginTransaction`/`commit`/`rollback`; `pool.query`
 * autocommits on a borrowed connection, so it cannot join a transaction.
 */
export type Queryable = Pool | PoolConnection;

/** Run a SELECT and return the row array. */
export async function queryRows<T extends RowDataPacket>(
  db: Queryable,
  sql: string,
  params: unknown[] = []
): Promise<T[]> {
  const [rows] = await db.query<T[]>(sql, params);
  return rows;
}
