import type { PoolConnection, ResultSetHeader, RowDataPacket } from "mysql2/promise";

import { getMysqlPool, queryRows, type Queryable } from "@/lib/server/database";
import { insertAppEvent } from "@/lib/app-event/insert-app-event";
import type { Broadcasting, PendingBroadcast } from "@/lib/server/event-broadcaster";
import { appEventSchema, type AppEvent } from "@/lib/models/app-event";
import { appointSchema, type Appoint } from "@/lib/models/appoint";
import { appointTimeSchema, type AppointTime } from "@/lib/models/appoint-time";
import { NotFoundError } from "@/lib/server/patient-service";

interface AppointRow extends RowDataPacket {
  appointId: number;
  appointTimeId: number;
  patientName: string;
  patientId: number;
  memo: string;
}

interface AppointTimeRow extends RowDataPacket {
  appointTimeId: number;
  date: string;
  fromTime: string;
  untilTime: string;
  kind: string;
  capacity: number;
}

type AppointTimeInput = Pick<
  AppointTimeRow,
  "appointTimeId" | "date" | "fromTime" | "untilTime" | "kind" | "capacity"
>;

interface AppEventRow extends RowDataPacket {
  appEventId: number;
  createdAt: string;
  model: string;
  kind: string;
  data: string;
}

export class AppointOperationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "AppointOperationError";
  }
}

function mapAppoint(row: AppointRow): Appoint {
  return appointSchema.parse({
    ...row,
    memo: row.memo ?? ""
  });
}

function mapAppointTime(row: AppointTimeInput): AppointTime {
  return appointTimeSchema.parse(row);
}

function overlaps(a: AppointTime, b: AppointTime): boolean {
  return !(a.untilTime <= b.fromTime || b.untilTime <= a.fromTime);
}

async function listAppointTimeForDate(date: string): Promise<AppointTime[]> {
  const rows = await queryRows<AppointTimeRow>(
    getMysqlPool(),
    `
      SELECT
        appoint_time_id AS appointTimeId,
        date,
        from_time AS fromTime,
        until_time AS untilTime,
        kind,
        capacity
      FROM appoint_time
      WHERE date = DATE(?)
      ORDER BY date, from_time
    `,
    [date]
  );
  return appointTimeSchema.array().parse(rows.map(mapAppointTime));
}

async function listAppointForAppointTime(appointTimeId: number): Promise<Appoint[]> {
  const rows = await queryRows<AppointRow>(
    getMysqlPool(),
    `
      SELECT
        appoint_id AS appointId,
        appoint_time_id AS appointTimeId,
        patient_name AS patientName,
        patient_id AS patientId,
        memo
      FROM appoint
      WHERE appoint_time_id = ?
      ORDER BY appoint_id
    `,
    [appointTimeId]
  );
  return rows.map(mapAppoint);
}

async function checkAppointTimeForUpdateOrEnter(
  appointTime: AppointTime
): Promise<void> {
  const appoints = await listAppointForAppointTime(appointTime.appointTimeId);
  if (appointTime.capacity < appoints.length) {
    throw new AppointOperationError("Appoint time capacity overflow");
  }
  const others = await listAppointTimeForDate(appointTime.date);
  for (const other of others) {
    if (other.appointTimeId === appointTime.appointTimeId) {
      continue;
    }
    if (overlaps(appointTime, other)) {
      throw new AppointOperationError("Appoint times overlap");
    }
  }
}

export async function getAppointTime(
  appointTimeId: number,
  db: Queryable = getMysqlPool()
): Promise<AppointTime> {
  const rows = await queryRows<AppointTimeRow>(
    db,
    `
      SELECT
        appoint_time_id AS appointTimeId,
        date,
        from_time AS fromTime,
        until_time AS untilTime,
        kind,
        capacity
      FROM appoint_time
      WHERE appoint_time_id = ?
      LIMIT 1
    `,
    [appointTimeId]
  );
  if (rows.length === 0) {
    throw new NotFoundError(`Appoint time ${appointTimeId} not found`);
  }
  return mapAppointTime(rows[0]);
}

export async function registerAppoint(
  appoint: Appoint,
  conn: PoolConnection
): Promise<Broadcasting<Appoint>> {
  const broadcasts: PendingBroadcast[] = [];
  const [atRows] = await conn.query<AppointTimeRow[]>(
    `
      SELECT
        appoint_time_id AS appointTimeId,
        date,
        from_time AS fromTime,
        until_time AS untilTime,
        kind,
        capacity
      FROM appoint_time
      WHERE appoint_time_id = ?
      FOR UPDATE
    `,
    [appoint.appointTimeId]
  );
  if (atRows.length === 0) {
    throw new NotFoundError(`Appoint time ${appoint.appointTimeId} not found`);
  }
  const capacity = atRows[0].capacity;
  const [cntRows] = await conn.query<(RowDataPacket & { cnt: number })[]>(
    `SELECT COUNT(*) AS cnt FROM appoint WHERE appoint_time_id = ?`,
    [appoint.appointTimeId]
  );
  if (cntRows[0].cnt >= capacity) {
    throw new AppointOperationError("予約枠の空きがありません");
  }
  const [result] = await conn.query<ResultSetHeader>(
    `
      INSERT INTO appoint (appoint_time_id, patient_name, patient_id, memo)
      VALUES (?, ?, ?, ?)
    `,
    [
      appoint.appointTimeId,
      appoint.patientName,
      appoint.patientId,
      appoint.memo ?? ""
    ]
  );
  const [rows] = await conn.query<AppointRow[]>(
    `
      SELECT
        appoint_id AS appointId,
        appoint_time_id AS appointTimeId,
        patient_name AS patientName,
        patient_id AS patientId,
        memo
      FROM appoint
      WHERE appoint_id = ?
      LIMIT 1
    `,
    [result.insertId]
  );
  const entered = mapAppoint(rows[0]);
  const appEventId = await insertAppEvent(conn, "appoint", "created", entered);
  broadcasts.push({ appEventId, model: "appoint", kind: "created", data: entered });
  return { value: entered, broadcasts };
}

export async function cancelAppoint(
  appointId: number,
  conn: PoolConnection
): Promise<Broadcasting<void>> {
  const broadcasts: PendingBroadcast[] = [];
  const appointRows = await queryRows<AppointRow>(
    conn,
    `SELECT appoint_id AS appointId, appoint_time_id AS appointTimeId, patient_name AS patientName, patient_id AS patientId, memo FROM appoint WHERE appoint_id = ?`,
    [appointId]
  );
  if (appointRows.length === 0) {
    throw new NotFoundError(`Appoint ${appointId} not found`);
  }
  const appoint = mapAppoint(appointRows[0]);
  const [result] = await conn.query<ResultSetHeader>(
    `DELETE FROM appoint WHERE appoint_id = ?`,
    [appointId]
  );
  if (result.affectedRows === 0) {
    throw new NotFoundError(`Appoint ${appointId} not found`);
  }
  const appEventId = await insertAppEvent(conn, "appoint", "deleted", appoint);
  broadcasts.push({ appEventId, model: "appoint", kind: "deleted", data: appoint });
  return { value: undefined, broadcasts };
}

export async function updateAppoint(
  appoint: Appoint,
  conn: PoolConnection
): Promise<Broadcasting<void>> {
  const broadcasts: PendingBroadcast[] = [];
  const [result] = await conn.query<ResultSetHeader>(
    `
      UPDATE appoint
      SET appoint_time_id = ?, patient_name = ?, patient_id = ?, memo = ?
      WHERE appoint_id = ?
    `,
    [
      appoint.appointTimeId,
      appoint.patientName,
      appoint.patientId,
      appoint.memo ?? "",
      appoint.appointId
    ]
  );
  if (result.affectedRows === 0) {
    throw new NotFoundError(`Appoint ${appoint.appointId} not found`);
  }
  const appEventId = await insertAppEvent(conn, "appoint", "updated", appoint);
  broadcasts.push({ appEventId, model: "appoint", kind: "updated", data: appoint });
  return { value: undefined, broadcasts };
}

export async function addAppointTime(
  appointTime: AppointTime,
  conn: PoolConnection
): Promise<Broadcasting<void>> {
  const broadcasts: PendingBroadcast[] = [];
  await checkAppointTimeForUpdateOrEnter(appointTime);
  const [result] = await conn.query<ResultSetHeader>(
    `
      INSERT INTO appoint_time (date, from_time, until_time, kind, capacity)
      VALUES (?, ?, ?, ?, ?)
    `,
    [
      appointTime.date,
      appointTime.fromTime,
      appointTime.untilTime,
      appointTime.kind,
      appointTime.capacity
    ]
  );
  const entered = await getAppointTime(result.insertId, conn);
  const appEventId = await insertAppEvent(conn, "appoint-time", "created", entered);
  broadcasts.push({ appEventId, model: "appoint-time", kind: "created", data: entered });
  return { value: undefined, broadcasts };
}

export async function updateAppointTime(
  appointTime: AppointTime,
  conn: PoolConnection
): Promise<Broadcasting<void>> {
  const broadcasts: PendingBroadcast[] = [];
  await checkAppointTimeForUpdateOrEnter(appointTime);
  const [result] = await conn.query<ResultSetHeader>(
    `
      UPDATE appoint_time
      SET date = ?, from_time = ?, until_time = ?, kind = ?, capacity = ?
      WHERE appoint_time_id = ?
    `,
    [
      appointTime.date,
      appointTime.fromTime,
      appointTime.untilTime,
      appointTime.kind,
      appointTime.capacity,
      appointTime.appointTimeId
    ]
  );
  if (result.affectedRows === 0) {
    throw new NotFoundError(`Appoint time ${appointTime.appointTimeId} not found`);
  }
  const appEventId = await insertAppEvent(conn, "appoint-time", "updated", appointTime);
  broadcasts.push({ appEventId, model: "appoint-time", kind: "updated", data: appointTime });
  return { value: undefined, broadcasts };
}

export async function deleteAppointTime(
  appointTimeId: number,
  conn: PoolConnection
): Promise<Broadcasting<void>> {
  const broadcasts: PendingBroadcast[] = [];
  const appoints = await listAppointForAppointTime(appointTimeId);
  if (appoints.length > 0) {
    throw new AppointOperationError(
      "Failed to delete appoint time: appoint exists"
    );
  }
  const at = await getAppointTime(appointTimeId);
  const [result] = await conn.query<ResultSetHeader>(
    `DELETE FROM appoint_time WHERE appoint_time_id = ?`,
    [appointTimeId]
  );
  if (result.affectedRows === 0) {
    throw new NotFoundError(`Appoint time ${appointTimeId} not found`);
  }
  const appEventId = await insertAppEvent(conn, "appoint-time", "deleted", at);
  broadcasts.push({ appEventId, model: "appoint-time", kind: "deleted", data: at });
  return { value: undefined, broadcasts };
}

export async function appointHistoryAt(
  appointTimeId: number
): Promise<AppEvent[]> {
  const rows = await queryRows<AppEventRow>(
    getMysqlPool(),
    `
      SELECT
        app_event_id AS appEventId,
        created_at AS createdAt,
        model,
        kind,
        data
      FROM app_event
      WHERE model = 'appoint' AND json_extract(data, '$.appointTimeId') = ?
      ORDER BY app_event_id
    `,
    [appointTimeId]
  );
  return appEventSchema.array().parse(rows.map((row) => ({
    appEventId: row.appEventId,
    createdAt: row.createdAt,
    model: row.model,
    kind: row.kind,
    data: typeof row.data === "string" ? row.data : JSON.stringify(row.data),
  })));
}

type AppointAndAppointTime = { appoint: Appoint; appointTime: AppointTime };

async function queryAppointAndTime(
  sql: string,
  params: unknown[]
): Promise<AppointAndAppointTime[]> {
  type Row = AppointRow &
    AppointTimeRow & {
      appointDate: string;
      appointFromTime: string;
      appointUntilTime: string;
      appointKind: string;
      appointCapacity: number;
    };
  const rows = await queryRows<Row>(getMysqlPool(), sql, params);
  return rows.map((row) => ({
    appoint: mapAppoint(row),
    appointTime: mapAppointTime({
      appointTimeId: row.appointTimeId,
      date: row.appointDate,
      fromTime: row.appointFromTime,
      untilTime: row.appointUntilTime,
      kind: row.appointKind,
      capacity: row.appointCapacity
    })
  }));
}

export async function searchAppointByPatientId(
  patientId: number
): Promise<AppointAndAppointTime[]> {
  return queryAppointAndTime(
    `
      SELECT
        ap.appoint_id AS appointId,
        ap.appoint_time_id AS appointTimeId,
        ap.patient_name AS patientName,
        ap.patient_id AS patientId,
        ap.memo,
        at.date AS appointDate,
        at.from_time AS appointFromTime,
        at.until_time AS appointUntilTime,
        at.kind AS appointKind,
        at.capacity AS appointCapacity
      FROM appoint ap
      INNER JOIN appoint_time at ON ap.appoint_time_id = at.appoint_time_id
      WHERE ap.patient_id = ?
      ORDER BY at.date DESC, at.from_time DESC
    `,
    [patientId]
  );
}

export async function searchAppointByPatientName(
  text: string
): Promise<AppointAndAppointTime[]> {
  return queryAppointAndTime(
    `
      SELECT
        ap.appoint_id AS appointId,
        ap.appoint_time_id AS appointTimeId,
        ap.patient_name AS patientName,
        ap.patient_id AS patientId,
        ap.memo,
        at.date AS appointDate,
        at.from_time AS appointFromTime,
        at.until_time AS appointUntilTime,
        at.kind AS appointKind,
        at.capacity AS appointCapacity
      FROM appoint ap
      INNER JOIN appoint_time at ON ap.appoint_time_id = at.appoint_time_id
      WHERE ap.patient_name LIKE ?
      ORDER BY at.date DESC, at.from_time DESC
    `,
    [`%${text}%`]
  );
}

export async function searchAppointByPatientName2(
  text1: string,
  text2: string
): Promise<AppointAndAppointTime[]> {
  return queryAppointAndTime(
    `
      SELECT
        ap.appoint_id AS appointId,
        ap.appoint_time_id AS appointTimeId,
        ap.patient_name AS patientName,
        ap.patient_id AS patientId,
        ap.memo,
        at.date AS appointDate,
        at.from_time AS appointFromTime,
        at.until_time AS appointUntilTime,
        at.kind AS appointKind,
        at.capacity AS appointCapacity
      FROM appoint ap
      INNER JOIN appoint_time at ON ap.appoint_time_id = at.appoint_time_id
      WHERE ap.patient_name LIKE ?
      ORDER BY at.date DESC, at.from_time DESC
    `,
    [`%${text1}%${text2}%`]
  );
}

export async function listAppointEvents(
  offset: number,
  limit: number
): Promise<AppEvent[]> {
  const rows = await queryRows<AppEventRow>(
    getMysqlPool(),
    `
      SELECT
        app_event_id AS appEventId,
        created_at AS createdAt,
        model,
        kind,
        data
      FROM app_event
      WHERE model = 'appoint'
      ORDER BY app_event_id DESC
      LIMIT ?
      OFFSET ?
    `,
    [limit, offset]
  );
  return appEventSchema.array().parse(rows.map((row) => ({
    appEventId: row.appEventId,
    createdAt: row.createdAt,
    model: row.model,
    kind: row.kind,
    data: typeof row.data === "string" ? row.data : JSON.stringify(row.data),
  })));
}
