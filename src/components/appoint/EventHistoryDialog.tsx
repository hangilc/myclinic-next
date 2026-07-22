"use client";

import { Loader2 } from "lucide-react";
import { useEffect, useState } from "react";

import { getAppointTime, listAppointEvents } from "@/lib/api";
import { parseAppointMemo } from "@/lib/appoint/appoint-memo";
import { DateWrapper } from "@/lib/date-wrapper";
import type { AppEvent } from "@/lib/models/app-event";
import { appointSchema, type Appoint } from "@/lib/models/appoint";
import type { AppointTime } from "@/lib/models/appoint-time";
import AppDialog from "@/components/ui-app/AppDialog";
import AppButton from "@/components/ui-app/AppButton";

interface EventHistoryDialogProps {
  isOpen: boolean;
  onClose: () => void;
  limit?: number;
}

function kindRep(kind: string): string {
  switch (kind) {
    case "created":
      return "作成";
    case "updated":
      return "変更";
    case "deleted":
      return "削除";
    default:
      return kind;
  }
}

function stripTags(memo: string): string {
  return memo.replace(/\{\{.*?\}\}/, "");
}

function formatDate(sqlDate: string, curYear: number): string {
  const d = DateWrapper.fromSqlDate(sqlDate);
  if (d.getYear() === curYear) {
    return `${d.getMonth()}月${d.getDay()}日（${d.getYoubi()}）`;
  }
  return `${d.getGengou()}${d.getNen()}年${d.getMonth()}月${d.getDay()}日（${d.getYoubi()}）`;
}

function formatCreatedAt(at: string): string {
  const d = DateWrapper.from(at);
  return `${d.getGengou()}${d.getNen()}年${d.getMonth()}月${d.getDay()}日（${d.getYoubi()}） ${d.getAmPm()}${d.getAmPmHours()}時${String(d.getMinutes()).padStart(2, "0")}分`;
}

type ParsedEvent = {
  event: AppEvent;
  appoint: Appoint;
  memoString: string;
  tags: string[];
};

function parseEvent(event: AppEvent): ParsedEvent | null {
  if (event.model !== "appoint") return null;
  try {
    const raw = JSON.parse(event.data);
    const result = appointSchema.safeParse(raw);
    if (!result.success) return null;
    const appoint = result.data;
    const { memoString, tags } = parseAppointMemo(appoint.memo);
    return { event, appoint, memoString, tags };
  } catch {
    return null;
  }
}

export default function EventHistoryDialog({
  isOpen,
  onClose,
  limit = 60,
}: EventHistoryDialogProps) {
  const [events, setEvents] = useState<AppEvent[] | null>(null);
  const [timeMap, setTimeMap] = useState<Record<number, AppointTime>>({});
  const [error, setError] = useState<string | null>(null);
  const curYear = new Date().getFullYear();

  useEffect(() => {
    if (!isOpen) return;
    let cancelled = false;
    setEvents(null);
    setTimeMap({});
    setError(null);
    (async () => {
      try {
        const list = await listAppointEvents(limit, 0);
        if (cancelled) return;
        setEvents(list);
        const ids = new Set<number>();
        for (const e of list) {
          if (e.model !== "appoint") continue;
          try {
            const raw = JSON.parse(e.data);
            const parsed = appointSchema.safeParse(raw);
            if (parsed.success) ids.add(parsed.data.appointTimeId);
          } catch {
            /* ignore */
          }
        }
        const entries = await Promise.all(
          Array.from(ids).map(async (id) => {
            try {
              const at = await getAppointTime(id);
              return [id, at] as const;
            } catch {
              return null;
            }
          }),
        );
        if (cancelled) return;
        const map: Record<number, AppointTime> = {};
        for (const entry of entries) {
          if (entry) map[entry[0]] = entry[1];
        }
        setTimeMap(map);
      } catch (e) {
        if (!cancelled) {
          setError((e as Error).message || "履歴の取得に失敗しました。");
        }
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [isOpen, limit]);

  const parsed = events
    ? events
        .map(parseEvent)
        .filter((p): p is ParsedEvent => p !== null)
    : [];

  return (
    <AppDialog
      open={isOpen}
      onClose={onClose}
      title="変更履歴"
      className="max-w-md"
      footer={
        <AppButton
          size="sm"
          variant="outline"
          className="border-gray-400"
          onClick={onClose}
        >
          閉じる
        </AppButton>
      }
    >
      <div className="min-w-96 max-w-96 max-h-80 overflow-y-auto">
        {error ? (
          <div className="text-[#e53e3e]">{error}</div>
        ) : events === null ? (
          <Loader2 className="animate-spin" size={24} />
        ) : parsed.length === 0 ? (
          <div className="text-gray-500">履歴はありません。</div>
        ) : (
          <div className="flex flex-col gap-3">
            {parsed.map(({ event, appoint, memoString, tags }) => {
              const at = timeMap[appoint.appointTimeId];
              return (
                <div key={event.appEventId}>
                  【{kindRep(event.kind)}】
                  {memoString && <>（{memoString}）</>}{" "}
                  {at && (
                    <>
                      {formatDate(at.date, curYear)}{" "}
                      {at.fromTime.substring(0, 5)} -{" "}
                      {at.untilTime.substring(0, 5)}{" "}
                    </>
                  )}
                  <span className="font-bold text-[#2b6cb0]">
                    {appoint.patientName}
                  </span>
                  {appoint.patientId > 0 && <> ({appoint.patientId})</>}{" "}
                  <span>{stripTags(appoint.memo)}</span>
                  {tags.map((tag, i) => (
                    <span key={i} className="ml-1">
                      {tag}
                    </span>
                  ))}{" "}
                  ({formatCreatedAt(event.createdAt)})
                </div>
              );
            })}
          </div>
        )}
      </div>
    </AppDialog>
  );
}
