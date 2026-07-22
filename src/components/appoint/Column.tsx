"use client";

import { useState } from "react";

import type { ColumnData } from "@/lib/appoint/column-data";
import { DateWrapper } from "@/lib/date-wrapper";
import { AppContextMenu, type AppMenuItem } from "@/components/ui-app/AppMenu";
import AppointTimeBlock from "./AppointTimeBlock";
import AppointTimeDialog from "./AppointTimeDialog";
import OnshiConfirmDialog from "./OnshiConfirmDialog";

interface ColumnProps {
  data: ColumnData;
  onRefreshDate: (date: string) => void | Promise<void>;
}

function formatMonthDayWeek(sqlDate: string): string {
  const d = DateWrapper.fromSqlDate(sqlDate);
  return `${d.getMonth()}月${d.getDay()}日（${d.getYoubi()}）`;
}

export default function Column({ data, onRefreshDate }: ColumnProps) {
  const opCode = data.op.code;
  const isHoliday = opCode === "national-holiday" || opCode === "ad-hoc-holiday";
  const borderColor = isHoliday ? "red" : "gray";
  const labelColor = isHoliday ? "red" : "inherit";
  const [addSlotOpen, setAddSlotOpen] = useState(false);
  const [onshiConfirmOpen, setOnshiConfirmOpen] = useState(false);

  const items: AppMenuItem[] = [
    {
      label: "予約枠追加",
      onClick: () => setAddSlotOpen(true),
    },
    {
      label: "資格確認",
      onClick: () => setOnshiConfirmOpen(true),
    },
  ];

  return (
    <div className="w-40" data-date={data.date}>
      <AppContextMenu
        items={items}
        trigger={
          <div
            className="bg-white font-bold rounded-[6px] border p-1 mb-2.5 select-none"
            style={{ borderColor }}
          >
            <span>{formatMonthDayWeek(data.date)}</span>
            <div style={{ color: labelColor }}>{data.op.name ?? ""}</div>
          </div>
        }
      />
      {data.appointTimes.map((at) => (
        <AppointTimeBlock
          key={at.appointTime.appointTimeId}
          data={at}
          siblings={data.appointTimes.map((s) => s.appointTime)}
          onRefreshDate={onRefreshDate}
        />
      ))}
      {addSlotOpen && (
        <AppointTimeDialog
          isOpen={addSlotOpen}
          onClose={() => setAddSlotOpen(false)}
          onChanged={() => {
            void onRefreshDate(data.date);
          }}
          date={data.date}
          siblings={data.appointTimes.map((a) => a.appointTime)}
        />
      )}
      {onshiConfirmOpen && (
        <OnshiConfirmDialog
          isOpen={onshiConfirmOpen}
          onClose={() => setOnshiConfirmOpen(false)}
          date={data.date}
          appoints={data.appointTimes.flatMap((atd) => atd.appoints)}
        />
      )}
    </div>
  );
}
