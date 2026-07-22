"use client";

import { useState, useId } from "react";
import type { DiseaseData } from "@/lib/models/disease-data";
import { DateWrapper } from "@/lib/date-wrapper";
import { nameToGengouForce } from "@/lib/wareki";
import { endDisease } from "@/lib/api";
import { useDiseaseState, useDiseaseDispatch } from "./disease-state";
import EditableDate from "@/components/EditableDate";
import AppButton from "@/components/ui-app/AppButton";
import AppLink from "@/components/ui-app/AppLink";

const SUSP_CODE = 8002;
const SMALLEST_POSTFIX_CODE = 8000;

interface DiseaseEndReasonDef {
  code: string;
  label: string;
}

const EndReasons: DiseaseEndReasonDef[] = [
  { code: "C", label: "治癒" },
  { code: "S", label: "中止" },
  { code: "D", label: "死亡" },
];

function hasSusp(data: DiseaseData): boolean {
  return data.adjList.some(
    (adj) => adj.shuushokugoMaster.shuushokugocode === SUSP_CODE,
  );
}

function diseaseFullName(data: DiseaseData): string {
  const pres: string[] = [];
  const posts: string[] = [];
  for (const adj of data.adjList) {
    if (adj.shuushokugoMaster.shuushokugocode < SMALLEST_POSTFIX_CODE) {
      pres.push(adj.shuushokugoMaster.name);
    } else {
      posts.push(adj.shuushokugoMaster.name);
    }
  }
  return pres.join("") + data.byoumeiMaster.name + posts.join("");
}

function startDateRep(dateStr: string): string {
  const dw = DateWrapper.from(dateStr);
  const gengou = nameToGengouForce(dw.getGengou());
  return `${gengou.alpha[0]}${dw.getNen()}.${dw.getMonth()}.${dw.getDay()}`;
}

function endDateForInput(startDates: string[]): DateWrapper {
  let latest: string | null = null;
  for (const s of startDates) {
    if (latest == null || s > latest) {
      latest = s;
    }
  }
  return latest ? DateWrapper.from(latest) : DateWrapper.today();
}

export default function Tenki() {
  const id = useId();
  const { currentDiseases } = useDiseaseState();
  const diseaseDispatch = useDiseaseDispatch();
  const [selected, setSelected] = useState<DiseaseData[]>([]);
  const [endDate, setEndDate] = useState(DateWrapper.today());
  const [endReason, setEndReason] = useState("C");

  function toggleSelected(d: DiseaseData, checked: boolean) {
    let next: DiseaseData[];
    if (checked) {
      next = [...selected, d];
    } else {
      next = selected.filter(
        (s) => s.disease.diseaseId !== d.disease.diseaseId,
      );
    }
    setSelected(next);
    if (next.length > 0) {
      setEndDate(endDateForInput(next.map((s) => s.disease.startDate)));
    }
  }

  function isSelected(d: DiseaseData): boolean {
    return selected.some((s) => s.disease.diseaseId === d.disease.diseaseId);
  }

  function doWeekClick(event: React.MouseEvent) {
    const n = event.shiftKey ? -7 : 7;
    setEndDate(endDate.incDay(n));
  }

  function doMonthClick(event: React.MouseEvent) {
    const n = event.shiftKey ? -1 : 1;
    setEndDate(endDate.incMonth(n));
  }

  function doTodayClick() {
    setEndDate(DateWrapper.today());
  }

  function doEndOfMonthClick() {
    setEndDate(endDate.getLastDayOfSameMonth());
  }

  function doEndOfLastMonthClick() {
    setEndDate(DateWrapper.today().getFirstDayOfSameMonth().incDay(-1));
  }

  async function doEnter() {
    for (const d of selected) {
      if (endDate.isBefore(d.disease.startDate)) {
        window.alert("終了日が開始日の前のものがあります。");
        return;
      }
    }
    try {
      const endDateSql = endDate.asSqlDate();
      for (const data of selected) {
        const reason = hasSusp(data) ? "S" : endReason;
        await endDisease(data.disease.diseaseId, endDateSql, reason);
      }
      await diseaseDispatch({ type: "reload-current" });
      void diseaseDispatch({ type: "set-mode", mode: "current" });
    } catch (ex) {
      const message = ex instanceof Error ? ex.message : String(ex);
      window.alert(message);
    }
  }

  return (
    <div>
      {currentDiseases.map((d, i) => {
        const checkId = `${id}-disease-${i}`;
        return (
          <div key={d.disease.diseaseId}>
            <input
              type="checkbox"
              id={checkId}
              checked={isSelected(d)}
              onChange={(e) => toggleSelected(d, e.target.checked)}
            />
            <label htmlFor={checkId}>
              {" "}{diseaseFullName(d)} ({startDateRep(d.disease.startDate)})
            </label>
          </div>
        );
      })}
      <div className="flex items-center gap-0 mt-2.5">
        <div className="text-sm">終了日：</div>
        <EditableDate variant="sm" date={endDate} onChange={setEndDate} />
      </div>
      <div className="flex items-center gap-1.5 mt-1.5 select-none">
        <AppLink onClick={(e) => doWeekClick(e)}>週</AppLink>
        <AppLink onClick={(e) => doMonthClick(e)}>月</AppLink>
        <AppLink onClick={() => doTodayClick()}>今日</AppLink>
        <AppLink onClick={() => doEndOfMonthClick()}>月末</AppLink>
        <AppLink onClick={() => doEndOfLastMonthClick()}>先月末</AppLink>
      </div>
      <div className="flex items-center gap-2.5 mt-2">
        {EndReasons.map((reason) => (
          <label key={reason.code} className="flex items-center gap-1 text-sm">
            <input
              type="radio"
              name={`${id}-reason`}
              checked={endReason === reason.code}
              onChange={() => setEndReason(reason.code)}
            />
            {reason.label}
          </label>
        ))}
      </div>
      <div className="mt-1.5">
        <AppButton
          size="xs"
          onClick={() => void doEnter()}
          disabled={selected.length === 0}
        >
          入力
        </AppButton>
      </div>
    </div>
  );
}
