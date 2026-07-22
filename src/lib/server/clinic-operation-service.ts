import { readFile, writeFile } from "fs/promises";
import path from "path";

import type { RowDataPacket } from "mysql2/promise";

import { getMysqlPool } from "@/lib/server/database";
import { DateWrapper } from "../date-wrapper";
import { requireConfigDir } from "./file-service";

export type ClinicOperationType =
  | "national-holiday"
  | "regular-holiday"
  | "ad-hoc-holiday"
  | "ad-hoc-workday"
  | "in-operation";

export type ClinicOperation = {
  type: ClinicOperationType;
  code: ClinicOperationType;
  name?: string;
};

type Shukujitsu = Record<string, Record<string, string>>;

function shukujitsuPath(): string {
  return path.join(requireConfigDir(), "shukujitsu.json");
}

async function loadShukujitsu(): Promise<Shukujitsu> {
  const content = await readFile(shukujitsuPath(), "utf8");
  return JSON.parse(content) as Shukujitsu;
}

export async function getShukujitsu(): Promise<Shukujitsu> {
  return loadShukujitsu();
}

export async function setShukujitsu(data: Shukujitsu): Promise<void> {
  const content = JSON.stringify(data, null, 2);
  await writeFile(shukujitsuPath(), content, "utf8");
}

function parseSqlDate(date: string): Date {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) {
    throw new Error(`invalid date: ${date}`);
  }
  const d = new Date(`${date}T00:00:00Z`);
  if (Number.isNaN(d.getTime())) {
    throw new Error(`invalid date: ${date}`);
  }
  return d;
}

function toSqlDate(date: Date): string {
  return DateWrapper.fromDate(date).asSqlDate();
}

function listDateRange(from: Date, upto: Date): Date[] {
  const result: Date[] = [];
  const cur = new Date(from.getTime());
  while (cur.getTime() <= upto.getTime()) {
    result.push(new Date(cur.getTime()));
    cur.setUTCDate(cur.getUTCDate() + 1);
  }
  return result;
}

function weekdayFromSqlDate(date: string): number {
  return parseSqlDate(date).getUTCDay();
}

export function resolveClinicOperation(
  shukujitsu: Shukujitsu,
  date: string
): ClinicOperation {
  let d: Date;
  try {
    d = parseSqlDate(date);
  } catch {
    const name = `invalid date: ${date}`;
    return { type: "in-operation", code: "in-operation", name };
  }

  const weekday = d.getUTCDay();
  const year = String(d.getUTCFullYear());
  const entry = shukujitsu[year]?.[date];
  const found = typeof entry === "string";

  if (found && entry.startsWith("ad-hoc-holiday:")) {
    if (!(weekday === 0 || weekday === 3)) {
      return {
        type: "ad-hoc-holiday",
        code: "ad-hoc-holiday",
        name: entry.slice("ad-hoc-holiday:".length)
      };
    }
  }

  if (found && entry.startsWith("ad-hoc-workday:")) {
    return {
      type: "ad-hoc-workday",
      code: "ad-hoc-workday",
      name: entry.slice("ad-hoc-workday:".length)
    };
  }

  if (weekday === 0 || weekday === 3) {
    return { type: "regular-holiday", code: "regular-holiday" };
  }

  if (found) {
    return {
      type: "national-holiday",
      code: "national-holiday",
      name: entry
    };
  }

  return { type: "in-operation", code: "in-operation" };
}

function defaultWeekdaySlots(date: string): Array<{ fromTime: string; untilTime: string; kind: string; capacity: number }> {
  const result: Array<{ fromTime: string; untilTime: string; kind: string; capacity: number }> = [];
  result.push({ fromTime: "09:40:00", untilTime: "10:00:00", kind: "regular", capacity: 1 });
  for (const h of [10, 11, 14, 15, 16]) {
    const h2 = String(h).padStart(2, "0");
    const next = String(h + 1).padStart(2, "0");
    result.push({ fromTime: `${h2}:00:00`, untilTime: `${h2}:20:00`, kind: "regular", capacity: h === 16 ? 0 : 1 });
    result.push({ fromTime: `${h2}:20:00`, untilTime: `${h2}:40:00`, kind: "regular", capacity: 1 });
    result.push({ fromTime: `${h2}:40:00`, untilTime: `${next}:00:00`, kind: "regular", capacity: h === 10 ? 0 : 1 });
  }
  result.push({ fromTime: "17:00:00", untilTime: "17:20:00", kind: "regular", capacity: 1 });
  return result;
}

function defaultSaturdaySlots(_date: string): Array<{ fromTime: string; untilTime: string; kind: string; capacity: number }> {
  const result: Array<{ fromTime: string; untilTime: string; kind: string; capacity: number }> = [];
  result.push({ fromTime: "09:40:00", untilTime: "10:00:00", kind: "regular", capacity: 1 });
  for (const h of [10, 11]) {
    const h2 = String(h).padStart(2, "0");
    const next = String(h + 1).padStart(2, "0");
    result.push({ fromTime: `${h2}:00:00`, untilTime: `${h2}:20:00`, kind: "regular", capacity: 1 });
    result.push({ fromTime: `${h2}:20:00`, untilTime: `${h2}:40:00`, kind: "regular", capacity: 1 });
    result.push({ fromTime: `${h2}:40:00`, untilTime: `${next}:00:00`, kind: "regular", capacity: 1 });
  }
  return result;
}

function listDefaultAppointTime(date: string): Array<{ fromTime: string; untilTime: string; kind: string; capacity: number }> {
  const weekday = weekdayFromSqlDate(date);
  if (weekday === 0 || weekday === 3) {
    return [];
  }
  if (weekday === 6) {
    return defaultSaturdaySlots(date);
  }
  return defaultWeekdaySlots(date);
}

async function countAppointTimeForDate(date: string): Promise<number> {
  const pool = getMysqlPool();
  const [rows] = await pool.query<Array<RowDataPacket & { value: number }>>(
    `SELECT COUNT(*) AS value FROM appoint_time WHERE date = DATE(?)`,
    [date]
  );
  return rows[0]?.value ?? 0;
}

export async function batchResolveClinicOperations(
  dates: string[]
): Promise<Record<string, ClinicOperation>> {
  const shukujitsu = await loadShukujitsu();
  const result: Record<string, ClinicOperation> = {};
  for (const date of dates) {
    result[date] = resolveClinicOperation(shukujitsu, date);
  }
  return result;
}

export type FillAppointTimeSlot = {
  date: string;
  fromTime: string;
  untilTime: string;
  kind: string;
  capacity: number;
};

export async function listFillAppointTimeSlots(
  from: string,
  upto: string,
): Promise<FillAppointTimeSlot[]> {
  const fromDate = parseSqlDate(from);
  const uptoDate = parseSqlDate(upto);
  const dates = listDateRange(fromDate, uptoDate).map(toSqlDate);
  const shukujitsu = await loadShukujitsu();

  const result: FillAppointTimeSlot[] = [];
  for (const date of dates) {
    const op = resolveClinicOperation(shukujitsu, date);
    if (op.type !== "in-operation") {
      continue;
    }
    const existing = await countAppointTimeForDate(date);
    if (existing > 0) {
      continue;
    }
    for (const slot of listDefaultAppointTime(date)) {
      result.push({
        date,
        fromTime: slot.fromTime,
        untilTime: slot.untilTime,
        kind: slot.kind,
        capacity: slot.capacity,
      });
    }
  }
  return result;
}
