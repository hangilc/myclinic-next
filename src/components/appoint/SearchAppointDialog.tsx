"use client";

import { useCallback, useEffect, useState } from "react";

import {
  searchAppointByPatientId,
  searchAppointByPatientName,
  searchAppointByPatientName2,
} from "@/lib/api";
import { parseAppointMemo } from "@/lib/appoint/appoint-memo";
import { resolveAppointKind } from "@/lib/appoint/appoint-kind";
import { DateWrapper } from "@/lib/date-wrapper";
import type { Appoint } from "@/lib/models/appoint";
import type { AppointTime } from "@/lib/models/appoint-time";
import { fromZenkakuWith, spaceMap } from "@/lib/zenkaku";
import AppDialog from "@/components/ui-app/AppDialog";
import AppButton from "@/components/ui-app/AppButton";
import AppInput from "@/components/ui-app/AppInput";

interface SearchAppointDialogProps {
  isOpen: boolean;
  onClose: () => void;
}

type ResultRow = [Appoint, AppointTime];

function formatDate(sqlDate: string, curYear: number): string {
  const d = DateWrapper.fromSqlDate(sqlDate);
  if (d.getYear() === curYear) {
    return `${d.getMonth()}月${d.getDay()}日（${d.getYoubi()}）`;
  }
  return `${d.getGengou()}${d.getNen()}年${d.getMonth()}月${d.getDay()}日（${d.getYoubi()}）`;
}

function memoPart(appoint: Appoint, appointTime: AppointTime): string {
  const parts: string[] = [];
  const { memoString, tags } = parseAppointMemo(appoint.memo);
  if (memoString) parts.push(memoString);
  parts.push(...tags);
  const kind = resolveAppointKind(appointTime.kind);
  if (kind?.label) parts.push(kind.label);
  return parts.join("、");
}

export default function SearchAppointDialog({
  isOpen,
  onClose,
}: SearchAppointDialogProps) {
  const [searchValue, setSearchValue] = useState("");
  const [results, setResults] = useState<ResultRow[]>([]);
  const [submitting, setSubmitting] = useState(false);
  const curYear = new Date().getFullYear();

  useEffect(() => {
    if (!isOpen) return;
    setSearchValue("");
    setResults([]);
    setSubmitting(false);
  }, [isOpen]);

  const doSearch = useCallback(async () => {
    const t = searchValue.trim();
    if (t === "") return;
    setSubmitting(true);
    try {
      let rows: ResultRow[];
      if (/^\d+$/.test(t)) {
        rows = await searchAppointByPatientId(parseInt(t, 10));
      } else {
        const m = /[ 　]/.exec(t);
        if (m) {
          const t1 = t.substring(0, m.index);
          const t2 = fromZenkakuWith(spaceMap, t.substring(m.index + 1)).trim();
          rows = await searchAppointByPatientName2(t1, t2);
        } else {
          rows = await searchAppointByPatientName(t);
        }
      }
      setResults(rows);
    } finally {
      setSubmitting(false);
    }
  }, [searchValue]);

  return (
    <AppDialog
      open={isOpen}
      onClose={onClose}
      title="予約検索"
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
      <div className="flex flex-col gap-3">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            void doSearch();
          }}
        >
          <div className="flex items-center gap-2">
            <AppInput
              size="sm"
              className="flex-1"
              placeholder="(患者番号）"
              value={searchValue}
              onChange={(e) => setSearchValue(e.target.value)}
              autoFocus
            />
            <AppButton
              type="submit"
              size="sm"
              variant="outline"
              className="border-gray-400"
              loading={submitting}
            >
              検索
            </AppButton>
          </div>
        </form>
        <div className="flex flex-col gap-2 border border-gray-300 p-2 min-h-72 max-h-72 overflow-y-auto">
          {results.length === 0 ? (
            <div className="text-gray-500">（結果なし）</div>
          ) : (
            results.map(([appoint, appointTime]) => {
              const memo = memoPart(appoint, appointTime);
              return (
                <div key={appoint.appointId}>
                  {appoint.patientName}
                  {appoint.patientId > 0 && <> ({appoint.patientId})</>}
                  {memo && <>（{memo}）</>}{" "}
                  {formatDate(appointTime.date, curYear)}{" "}
                  {appointTime.fromTime.substring(0, 5)} -{" "}
                  {appointTime.untilTime.substring(0, 5)}
                </div>
              );
            })
          )}
        </div>
      </div>
    </AppDialog>
  );
}
