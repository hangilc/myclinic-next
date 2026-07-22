"use client";

import { Loader2 } from "lucide-react";
import { useCallback, useEffect, useState } from "react";

import {
  startAppEventService,
  stopAppEventService,
} from "@/lib/app-event/app-event-service";
import { useAppModelEvent } from "@/lib/app-event/use-app-event";
import {
  addAppointTime,
  batchResolveClinicOperations,
  listAppoints,
  listFillAppointTimeSlots,
} from "@/lib/api";
import { DateWrapper } from "@/lib/date-wrapper";
import { ColumnData } from "@/lib/appoint/column-data";
import { AppointTimeData } from "@/lib/appoint/appoint-time-data";
import {
  applyAppointCreated,
  applyAppointDeleted,
  applyAppointTimeCreated,
  applyAppointTimeDeleted,
  applyAppointTimeUpdated,
  applyAppointUpdated,
} from "@/lib/appoint/events";
import type { ClinicOperation } from "@/lib/models/clinic-operation";

import Header from "./Header";
import TopRow from "./TopRow";
import Column from "./Column";

function getStartDateOf(date: Date): string {
  return DateWrapper.fromDate(date).getFirstDayOfWeek().asSqlDate();
}

interface AppointMainProps {
  admin?: boolean;
}

export default function AppointMain({ admin = false }: AppointMainProps) {
  const [startDate, setStartDate] = useState<string>(() =>
    getStartDateOf(new Date()),
  );
  const [cols, setCols] = useState<ColumnData[]>([]);
  const [loading, setLoading] = useState<boolean>(false);

  const buildColumnData = useCallback(
    async (
      date: string,
      op: ClinicOperation,
    ): Promise<ColumnData> => {
      const pairs = await listAppoints(date);
      const appoints = pairs.map(
        ({ appointTime, appoints: as }) =>
          new AppointTimeData(appointTime, as, undefined),
      );
      for (let i = appoints.length - 2; i >= 0; i--) {
        const atd = appoints[i];
        const next = appoints[i + 1];
        if (next.isRegularVacant && atd.isConsecutiveTo(next)) {
          atd.followingVacant = next.appointTime;
        }
      }
      return new ColumnData(date, op, appoints);
    },
    [],
  );

  const initColumns = useCallback(
    async (startSqlDate: string) => {
      setLoading(true);
      try {
        const dates = DateWrapper.range(
          DateWrapper.fromSqlDate(startSqlDate),
          7,
        ).map((d) => d.asSqlDate());
        const map = await batchResolveClinicOperations(dates);
        const operatingDates = dates.filter(
          (d) => map[d]?.code !== "regular-holiday",
        );
        const results = await Promise.all(
          operatingDates.map((d) => buildColumnData(d, map[d])),
        );
        setCols(results);
      } finally {
        setLoading(false);
      }
    },
    [buildColumnData],
  );

  const refreshDate = useCallback(
    async (date: string) => {
      const map = await batchResolveClinicOperations([date]);
      const op = map[date];
      if (!op || op.code === "regular-holiday") {
        return;
      }
      const updated = await buildColumnData(date, op);
      setCols((prev) => prev.map((c) => (c.date === date ? updated : c)));
    },
    [buildColumnData],
  );

  useEffect(() => {
    void initColumns(startDate);
  }, [initColumns, startDate]);

  useEffect(() => {
    startAppEventService();
    return () => stopAppEventService();
  }, []);

  useAppModelEvent(
    "appoint-time",
    useCallback((kind, at) => {
      setCols((prev) => {
        if (kind === "created") return applyAppointTimeCreated(prev, at);
        if (kind === "updated") return applyAppointTimeUpdated(prev, at);
        if (kind === "deleted") return applyAppointTimeDeleted(prev, at);
        return prev;
      });
    }, []),
  );

  useAppModelEvent(
    "appoint",
    useCallback((kind, a) => {
      setCols((prev) => {
        if (kind === "created") return applyAppointCreated(prev, a);
        if (kind === "updated") return applyAppointUpdated(prev, a);
        if (kind === "deleted") return applyAppointDeleted(prev, a);
        return prev;
      });
    }, []),
  );

  const doMoveWeeks = useCallback((n: number) => {
    setStartDate((prev) =>
      DateWrapper.fromSqlDate(prev).incDay(n * 7).asSqlDate(),
    );
  }, []);

  const doThisWeek = useCallback(() => {
    setStartDate(getStartDateOf(new Date()));
  }, []);

  const doFillAppointTimes = useCallback(async () => {
    const start = DateWrapper.fromSqlDate(startDate);
    const end = start.incDay(6);
    let slots;
    try {
      slots = await listFillAppointTimeSlots(
        start.asSqlDate(),
        end.asSqlDate(),
      );
    } catch (e) {
      alert((e as Error).message || "予約枠の取得に失敗しました。");
      return;
    }
    if (slots.length === 0) {
      alert("新規追加する予約枠はありません。");
      return;
    }
    for (const slot of slots) {
      try {
        await addAppointTime({ appointTimeId: 0, ...slot });
      } catch (e) {
        alert((e as Error).message || "予約枠の割り当てに失敗しました。");
        return;
      }
    }
  }, [startDate]);

  return (
    <div className="flex justify-center my-2.5">
      <div>
        <Header />
        <TopRow
          admin={admin}
          onMoveWeeks={doMoveWeeks}
          onThisWeek={doThisWeek}
          onFillAppointTimes={doFillAppointTimes}
        />
        <div className="flex justify-center gap-4">
          {loading && cols.length === 0 ? (
            <Loader2 className="animate-spin" size={24} />
          ) : (
            cols.map((col) => (
              <Column
                key={col.date}
                data={col}
                onRefreshDate={refreshDate}
              />
            ))
          )}
        </div>
      </div>
    </div>
  );
}
