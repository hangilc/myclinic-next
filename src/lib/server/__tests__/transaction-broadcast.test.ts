import { jest, describe, it, expect, beforeEach } from "@jest/globals";

import {
  eventBroadcaster,
  flushBroadcasts,
  type PendingBroadcast
} from "../event-broadcaster";

// A fake PoolConnection that records its lifecycle calls in order, so we can
// assert begin/commit/rollback/release sequencing without a real database.
function makeConn() {
  const calls: string[] = [];
  return {
    calls,
    beginTransaction: jest.fn(async () => {
      calls.push("begin");
    }),
    commit: jest.fn(async () => {
      calls.push("commit");
    }),
    rollback: jest.fn(async () => {
      calls.push("rollback");
    }),
    release: jest.fn(() => {
      calls.push("release");
    }),
    query: jest.fn(async () => {
      calls.push("query");
      return [[], []] as unknown;
    })
  };
}

let conn = makeConn();
const fakePool = { getConnection: jest.fn(async () => conn) };

// database.ts calls `mysql.createPool(...)` lazily inside getMysqlPool(); return
// our fake pool so withTransaction runs entirely against the recording conn.
jest.unstable_mockModule("mysql2/promise", () => ({
  __esModule: true,
  default: { createPool: () => fakePool },
  createPool: () => fakePool
}));

// createPool still reads these before the (mocked) connect, so they must exist.
process.env.MYCLINIC_DB_HOST ??= "test";
process.env.MYCLINIC_DB_USER ??= "test";
process.env.MYCLINIC_DB_PASS ??= "test";

const { withTransaction } = await import("../database");

beforeEach(() => {
  conn = makeConn();
});

describe("withTransaction", () => {
  it("begins, commits, releases, and returns the handler result", async () => {
    const result = await withTransaction(async (c) => {
      await c.query("SELECT 1", []);
      return 42;
    });

    expect(result).toBe(42);
    expect(conn.calls).toEqual(["begin", "query", "commit", "release"]);
    expect(conn.rollback).not.toHaveBeenCalled();
  });

  it("rolls back and rethrows when the handler throws, still releasing", async () => {
    await expect(
      withTransaction(async () => {
        throw new Error("boom");
      })
    ).rejects.toThrow("boom");

    expect(conn.calls).toEqual(["begin", "rollback", "release"]);
    expect(conn.commit).not.toHaveBeenCalled();
  });
});

// The core invariant of the refactor: a mutation returns its events, and the
// route publishes them ONLY after the transaction has committed.
describe("mutation → route broadcast contract", () => {
  it("broadcasts after the transaction commits on success", async () => {
    const received: number[] = [];
    const unsubscribe = eventBroadcaster.subscribe((m) => {
      if (m.format === "appevent") received.push(m.data.appEventId);
    });

    // Shape of a route handler: run the mutation in a transaction, then flush.
    const { value, broadcasts } = await withTransaction(async (c) => {
      await c.query("INSERT INTO patient ...", []);
      return {
        value: "created",
        broadcasts: [
          { appEventId: 7, model: "patient", kind: "created", data: { patientId: 1 } }
        ] as PendingBroadcast[]
      };
    });
    flushBroadcasts(broadcasts);
    unsubscribe();

    expect(value).toBe("created");
    expect(received).toEqual([7]);
    // commit must have happened (before the broadcast, which runs after await).
    expect(conn.calls).toEqual(["begin", "query", "commit", "release"]);
  });

  it("does NOT broadcast when the mutation throws — a rollback emits no phantom event", async () => {
    const received: number[] = [];
    const unsubscribe = eventBroadcaster.subscribe((m) => {
      if (m.format === "appevent") received.push(m.data.appEventId);
    });

    const routeFlow = async () => {
      const { broadcasts } = await withTransaction(
        async (c): Promise<{ broadcasts: PendingBroadcast[] }> => {
          await c.query("INSERT INTO patient ...", []);
          throw new Error("constraint violation");
        }
      );
      // Never reached: withTransaction rethrows after rollback.
      flushBroadcasts(broadcasts);
    };

    await expect(routeFlow()).rejects.toThrow("constraint violation");
    unsubscribe();

    expect(received).toEqual([]);
    expect(conn.calls).toEqual(["begin", "query", "rollback", "release"]);
    expect(conn.commit).not.toHaveBeenCalled();
  });
});
