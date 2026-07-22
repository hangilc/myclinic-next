import { jest, describe, it, expect, beforeEach } from "@jest/globals";

// Reproduces the "予約枠追加" POST 500: addAppointTime INSERTs on the transaction
// connection, then reloads the row. If the reload reads via the POOL (a different
// connection) it cannot see the still-uncommitted row, so getAppointTime throws
// NotFoundError → the route returns 500. This test models that connection split:
// the transaction `conn` sees its own INSERT; the pool does not.

const APPOINT_TIME_ROW = {
  appointTimeId: 123,
  date: "2025-08-01",
  fromTime: "09:00:00",
  untilTime: "09:30:00",
  kind: "regular",
  capacity: 1
};

// The transaction connection: sees its own INSERT on a subsequent SELECT.
function makeConn() {
  return {
    beginTransaction: jest.fn(async () => {}),
    commit: jest.fn(async () => {}),
    rollback: jest.fn(async () => {}),
    release: jest.fn(() => {}),
    query: jest.fn(async (sql: string) => {
      if (/INSERT INTO appoint_time/i.test(sql)) {
        return [{ insertId: 123, affectedRows: 1 }, undefined];
      }
      if (/INSERT INTO app_event/i.test(sql)) {
        return [{ insertId: 999, affectedRows: 1 }, undefined];
      }
      if (/FROM appoint_time/i.test(sql)) {
        return [[APPOINT_TIME_ROW], []]; // conn CAN see its uncommitted insert
      }
      return [[], []];
    })
  };
}

let conn = makeConn();

// The pool: used by getMysqlPool()-based reads. It represents a *separate*
// connection that cannot see the transaction's uncommitted INSERT.
const fakePool = {
  getConnection: jest.fn(async () => conn),
  query: jest.fn(async () => [[], []]) // never sees the uncommitted appoint_time row
};

jest.unstable_mockModule("mysql2/promise", () => ({
  __esModule: true,
  default: { createPool: () => fakePool },
  createPool: () => fakePool
}));

process.env.MYCLINIC_DB_HOST ??= "test";
process.env.MYCLINIC_DB_USER ??= "test";
process.env.MYCLINIC_DB_PASS ??= "test";

const { withTransaction } = await import("../database");
const { addAppointTime } = await import("../appoint-service");

beforeEach(() => {
  conn = makeConn();
});

describe("addAppointTime (予約枠追加)", () => {
  const input = {
    appointTimeId: 0,
    date: "2025-08-01",
    fromTime: "09:00:00",
    untilTime: "09:30:00",
    kind: "regular",
    capacity: 1
  };

  it("succeeds inside a transaction and broadcasts the created appoint-time", async () => {
    const { broadcasts } = await withTransaction((c) =>
      addAppointTime(input, c as never)
    );

    expect(broadcasts).toHaveLength(1);
    expect(broadcasts[0]).toMatchObject({
      appEventId: 999,
      model: "appoint-time",
      kind: "created"
    });
    expect(broadcasts[0].data).toMatchObject({ appointTimeId: 123 });
    // The row must have been reloaded on the transaction connection, not the pool.
    expect(conn.commit).toHaveBeenCalledTimes(1);
    expect(conn.rollback).not.toHaveBeenCalled();
  });
});
