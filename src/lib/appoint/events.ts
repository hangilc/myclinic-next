import type { Appoint } from "@/lib/models/appoint";
import type { AppointTime } from "@/lib/models/appoint-time";

import { AppointTimeData } from "./appoint-time-data";
import { ColumnData } from "./column-data";

function recomputeFollowing(list: AppointTimeData[]): void {
  for (let i = 0; i < list.length; i++) {
    const cur = list[i];
    const next = list[i + 1];
    if (next && next.isRegularVacant && cur.isConsecutiveTo(next)) {
      cur.followingVacant = next.appointTime;
    } else {
      cur.followingVacant = undefined;
    }
  }
}

function sortByFromTime(list: AppointTimeData[]): AppointTimeData[] {
  return [...list].sort((a, b) =>
    a.appointTime.fromTime.localeCompare(b.appointTime.fromTime),
  );
}

function cloneCol(col: ColumnData, list: AppointTimeData[]): ColumnData {
  return new ColumnData(col.date, col.op, list);
}

function mapCol(
  cols: ColumnData[],
  date: string,
  transform: (col: ColumnData) => ColumnData,
): ColumnData[] {
  let changed = false;
  const next = cols.map((c) => {
    if (c.date !== date) return c;
    changed = true;
    return transform(c);
  });
  return changed ? next : cols;
}

export function applyAppointTimeCreated(
  cols: ColumnData[],
  at: AppointTime,
): ColumnData[] {
  return mapCol(cols, at.date, (col) => {
    if (
      col.appointTimes.some(
        (a) => a.appointTime.appointTimeId === at.appointTimeId,
      )
    ) {
      return col;
    }
    const list = sortByFromTime([
      ...col.appointTimes,
      new AppointTimeData(at, [], undefined),
    ]);
    recomputeFollowing(list);
    return cloneCol(col, list);
  });
}

export function applyAppointTimeUpdated(
  cols: ColumnData[],
  at: AppointTime,
): ColumnData[] {
  return mapCol(cols, at.date, (col) => {
    const i = col.appointTimes.findIndex(
      (a) => a.appointTime.appointTimeId === at.appointTimeId,
    );
    if (i < 0) return col;
    const list = col.appointTimes.map((a, idx) =>
      idx === i ? new AppointTimeData(at, a.appoints, a.followingVacant) : a,
    );
    const sorted = sortByFromTime(list);
    recomputeFollowing(sorted);
    return cloneCol(col, sorted);
  });
}

export function applyAppointTimeDeleted(
  cols: ColumnData[],
  at: AppointTime,
): ColumnData[] {
  return mapCol(cols, at.date, (col) => {
    const list = col.appointTimes.filter(
      (a) => a.appointTime.appointTimeId !== at.appointTimeId,
    );
    if (list.length === col.appointTimes.length) return col;
    recomputeFollowing(list);
    return cloneCol(col, list);
  });
}

function mapColByAppointTimeId(
  cols: ColumnData[],
  appointTimeId: number,
  transform: (col: ColumnData) => ColumnData,
): ColumnData[] {
  let changed = false;
  const next = cols.map((c) => {
    if (
      !c.appointTimes.some(
        (a) => a.appointTime.appointTimeId === appointTimeId,
      )
    ) {
      return c;
    }
    changed = true;
    return transform(c);
  });
  return changed ? next : cols;
}

export function applyAppointCreated(
  cols: ColumnData[],
  a: Appoint,
): ColumnData[] {
  return mapColByAppointTimeId(cols, a.appointTimeId, (col) => {
    const list = col.appointTimes.map((atd) => {
      if (atd.appointTime.appointTimeId !== a.appointTimeId) return atd;
      if (atd.appoints.some((x) => x.appointId === a.appointId)) return atd;
      return new AppointTimeData(
        atd.appointTime,
        [...atd.appoints, a],
        atd.followingVacant,
      );
    });
    recomputeFollowing(list);
    return cloneCol(col, list);
  });
}

export function applyAppointUpdated(
  cols: ColumnData[],
  a: Appoint,
): ColumnData[] {
  return mapColByAppointTimeId(cols, a.appointTimeId, (col) => {
    const list = col.appointTimes.map((atd) => {
      if (atd.appointTime.appointTimeId !== a.appointTimeId) return atd;
      const i = atd.appoints.findIndex((x) => x.appointId === a.appointId);
      if (i < 0) return atd;
      const appoints = atd.appoints.map((x, idx) => (idx === i ? a : x));
      return new AppointTimeData(atd.appointTime, appoints, atd.followingVacant);
    });
    return cloneCol(col, list);
  });
}

export function applyAppointDeleted(
  cols: ColumnData[],
  a: Appoint,
): ColumnData[] {
  return mapColByAppointTimeId(cols, a.appointTimeId, (col) => {
    const list = col.appointTimes.map((atd) => {
      if (atd.appointTime.appointTimeId !== a.appointTimeId) return atd;
      const appoints = atd.appoints.filter((x) => x.appointId !== a.appointId);
      if (appoints.length === atd.appoints.length) return atd;
      return new AppointTimeData(atd.appointTime, appoints, atd.followingVacant);
    });
    recomputeFollowing(list);
    return cloneCol(col, list);
  });
}
