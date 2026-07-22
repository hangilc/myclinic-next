"use client";

import { useState } from "react";

import { deleteAppointTime } from "@/lib/api";
import type { AppointTimeData } from "@/lib/appoint/appoint-time-data";
import { resolveAppointKind } from "@/lib/appoint/appoint-kind";
import type { Appoint } from "@/lib/models/appoint";
import type { AppointTime } from "@/lib/models/appoint-time";
import { AppContextMenu, type AppMenuItem } from "@/components/ui-app/AppMenu";
import AppointPatient from "./AppointPatient";
import AppointDialog from "./AppointDialog";
import AppointTimeDialog from "./AppointTimeDialog";
import AppointTimeHistoryDialog from "./AppointTimeHistoryDialog";
import OnshiConfirmDialog from "./OnshiConfirmDialog";

interface AppointTimeBlockProps {
  data: AppointTimeData;
  siblings: AppointTime[];
  onRefreshDate: (date: string) => void | Promise<void>;
}

function timeText(data: AppointTimeData): string {
  const from = data.appointTime.fromTime.substring(0, 5);
  const until = data.appointTime.untilTime.substring(0, 5);
  return `${from} - ${until}`;
}

function capacityRep(data: AppointTimeData): string {
  if (
    data.appointTime.kind === "regular" &&
    data.appointTime.capacity === 1
  ) {
    return "";
  }
  return `(${data.appointTime.capacity})`;
}

function appointKindRep(data: AppointTimeData): string {
  const rep = resolveAppointKind(data.appointTime.kind)?.label;
  return rep ? `[${rep}]` : "";
}

type KindStyle = {
  bg?: string;
  border?: string;
};

function styleFor(kind: string, vacant: boolean): KindStyle {
  switch (kind) {
    case "regular":
      return { bg: vacant ? "#9e9" : "#e8e8e8" };
    case "flu-vac":
      return { bg: vacant ? "#ffdab9" : "#ffefd5" };
    case "covid-vac-pfizer":
      return {
        border: "2px solid blue",
        bg: vacant ? "#e7feff" : undefined,
      };
    case "covid-vac-pfizer-om":
      return {
        border: "2px solid green",
        bg: vacant ? "#efe" : undefined,
      };
    case "covid-vac-moderna":
      return {
        border: "2px solid orange",
        bg: vacant ? "#ffefd5" : undefined,
      };
    default:
      return {};
  }
}

export default function AppointTimeBlock({
  data,
  siblings,
  onRefreshDate,
}: AppointTimeBlockProps) {
  const vacant = data.appoints.length < data.appointTime.capacity;
  const style = styleFor(data.appointTime.kind, vacant);
  const [dialogMode, setDialogMode] = useState<
    { kind: "closed" } | { kind: "new" } | { kind: "edit"; init: Appoint }
  >({ kind: "closed" });
  const [editSlotOpen, setEditSlotOpen] = useState(false);
  const [onshiOpen, setOnshiOpen] = useState(false);
  const [historyOpen, setHistoryOpen] = useState(false);

  async function doDelete() {
    if (data.appoints.length > 0) {
      alert("予約がはいっているので、この予約枠を削除できません。");
      return;
    }
    if (!confirm("この予約枠を削除しますか？")) return;
    try {
      await deleteAppointTime(data.appointTime.appointTimeId);
    } catch (e) {
      alert((e as Error).message || "予約枠の削除に失敗しました。");
    }
  }

  const slotMenuItems: AppMenuItem[] = [
    {
      label: "変更履歴",
      onClick: () => setHistoryOpen(true),
    },
    {
      label: "編集",
      onClick: () => setEditSlotOpen(true),
    },
    {
      label: "削除",
      onClick: () => {
        void doDelete();
      },
    },
    {
      label: "資格確認",
      onClick: () => setOnshiOpen(true),
    },
  ];

  return (
    <>
      <div
        className={`mb-1.5 p-1 rounded-[6px] ${vacant ? "font-bold" : "font-normal"}`}
        style={{ background: style.bg, border: style.border }}
      >
        <AppContextMenu
          items={slotMenuItems}
          trigger={
            <div
              className={`select-none ${data.hasVacancy ? "cursor-pointer" : "cursor-default"}`}
              onClick={() => {
                if (data.hasVacancy) setDialogMode({ kind: "new" });
              }}
            >
              <div>
                <span>{timeText(data)}</span> <span>{capacityRep(data)}</span>
              </div>
              <div>{appointKindRep(data)}</div>
            </div>
          }
        />
        {data.appoints.map((appoint) => (
          <AppointPatient
            key={appoint.appointId}
            data={appoint}
            onClick={(a) => setDialogMode({ kind: "edit", init: a })}
          />
        ))}
      </div>
      {dialogMode.kind !== "closed" && (
        <AppointDialog
          isOpen={true}
          onClose={() => setDialogMode({ kind: "closed" })}
          onChanged={() => {
            void onRefreshDate(data.appointTime.date);
          }}
          data={data}
          init={dialogMode.kind === "edit" ? dialogMode.init : undefined}
        />
      )}
      {editSlotOpen && (
        <AppointTimeDialog
          isOpen={editSlotOpen}
          onClose={() => setEditSlotOpen(false)}
          onChanged={() => {
            void onRefreshDate(data.appointTime.date);
          }}
          date={data.appointTime.date}
          siblings={siblings}
          init={data.appointTime}
        />
      )}
      {onshiOpen && (
        <OnshiConfirmDialog
          isOpen={onshiOpen}
          onClose={() => setOnshiOpen(false)}
          date={data.appointTime.date}
          appoints={data.appoints}
          minLines={data.appoints.length + 1}
        />
      )}
      {historyOpen && (
        <AppointTimeHistoryDialog
          isOpen={historyOpen}
          onClose={() => setHistoryOpen(false)}
          appointTime={data.appointTime}
        />
      )}
    </>
  );
}
