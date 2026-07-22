"use client";

import { useState } from "react";
import {
  batchGetVisit,
  getPatient,
  listVisitByMonth,
  listVisitIdByPatientAndMonth,
} from "@/lib/api";
import type { Patient } from "@/lib/models/patient";
import type { Visit } from "@/lib/models/visit";
import { checkForRcptVisits, type RcptVisitError } from "./check";
import {
  useExamState,
  useExamDispatch,
} from "@/components/practice/exam/exam-state";
import AppButton from "@/components/ui-app/AppButton";
import AppInput from "@/components/ui-app/AppInput";

function defaultShinryouYearMonth(): string {
  const now = new Date();
  const d = now.getDate();
  if (d <= 10) {
    now.setMonth(now.getMonth() - 1);
  }
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, "0");
  return `${y}${m}`;
}

function hasHokenOrKouhi(visit: Visit): boolean {
  if (visit.shahokokuhoId > 0 || visit.koukikoureiId > 0) {
    return true;
  }
  return visit.kouhi1Id > 0 || visit.kouhi2Id > 0 || visit.kouhi3Id > 0;
}

function groupByPatient(visits: Visit[]): Visit[][] {
  const map = new Map<number, Visit[]>();
  for (const visit of visits) {
    if (!hasHokenOrKouhi(visit)) continue;
    const pid = visit.patientId;
    const list = map.get(pid);
    if (list) {
      list.push(visit);
    } else {
      map.set(pid, [visit]);
    }
  }
  return [...map.values()];
}

interface ErrorEntry {
  patient: Patient;
  checkErrors: RcptVisitError[];
}

export default function RcptCheck() {
  const [shinryouYearMonth, setShinryouYearMonth] = useState(
    defaultShinryouYearMonth()
  );
  const [patientTotal, setPatientTotal] = useState(0);
  const [current, setCurrent] = useState(0);
  const [errors, setErrors] = useState<ErrorEntry[]>([]);
  const [running, setRunning] = useState(false);
  const examState = useExamState();
  const examDispatch = useExamDispatch();

  // レセプトチェックpaneでの修正を、同一ページの診察pane（共有ExamState）へ
  // 反映する。修正した患者が診察paneの現患者と一致する場合、読み込んでいる
  // visit を再読込して請求チェックを再実行する（App event に依存しない）。
  async function refreshExamPane(patientId: number) {
    if (examState.currentPatient?.patientId !== patientId) return;
    const visitIds = examState.visits.map((v) => v.visitId);
    await examDispatch({ type: "reload-all-visits" });
    for (const visitId of visitIds) {
      const errs = await checkForRcptVisits([visitId]);
      await examDispatch({
        type: "update-rcpt-check",
        visitId,
        modifier: () => errs,
      });
    }
  }

  function getYear(): number {
    return parseInt(shinryouYearMonth.substring(0, 4));
  }

  function getMonth(): number {
    return parseInt(shinryouYearMonth.substring(4, 6));
  }

  async function doStart() {
    const year = getYear();
    const month = getMonth();
    const allVisits = await listVisitByMonth(year, month);
    const visitsList = groupByPatient(allVisits);
    setCurrent(0);
    setPatientTotal(visitsList.length);
    setErrors([]);
    setRunning(true);
    const newErrors: ErrorEntry[] = [];
    for (let i = 0; i < visitsList.length; i++) {
      const visits = visitsList[i];
      if (visits.length === 0) continue;
      setCurrent(i + 1);
      const errs = await checkForRcptVisits(visits.map((v) => v.visitId));
      if (errs.length > 0) {
        const patient = await getPatient(visits[0].patientId);
        newErrors.push({
          patient,
          checkErrors: errs,
        });
        setErrors([...newErrors]);
      }
    }
    setRunning(false);
  }

  async function recheck(patientId: number): Promise<RcptVisitError[]> {
    const visitIds = await listVisitIdByPatientAndMonth(
      patientId,
      getYear(),
      getMonth()
    );
    const visitMap = await batchGetVisit(visitIds);
    const filtered = visitIds.filter((id) => {
      const visit = visitMap[id];
      return visit !== undefined && hasHokenOrKouhi(visit);
    });
    return checkForRcptVisits(filtered);
  }

  async function doFix(fix: () => Promise<void>, patientId: number) {
    await fix();
    const errs = await recheck(patientId);
    if (errs.length === 0) {
      setErrors((prev) => prev.filter((e) => e.patient.patientId !== patientId));
    } else {
      setErrors((prev) =>
        prev.map((e) =>
          e.patient.patientId === patientId
            ? { patient: e.patient, checkErrors: errs }
            : e
        )
      );
    }
    await refreshExamPane(patientId);
  }

  return (
    <div>
      <div className="flex flex-col gap-3">
        <div className="flex items-center gap-2">
          <div className="text-sm">診療年月：</div>
          <AppInput
            size="sm"
            value={shinryouYearMonth}
            onChange={(e) => setShinryouYearMonth(e.target.value)}
            className="max-w-[8em]"
          />
        </div>
        <div>
          <AppButton size="sm" onClick={() => void doStart()} disabled={running}>
            スタート
          </AppButton>
        </div>
        {patientTotal > 0 && (
          <div className="text-sm">
            {current} / {patientTotal}
          </div>
        )}
        <div className="flex flex-col gap-2">
          {errors.map((error) => (
            <div
              key={error.patient.patientId}
              className="border rounded-md p-3"
            >
              <div className="text-sm font-bold">
                ({error.patient.patientId}) {error.patient.lastName}
                {error.patient.firstName}
              </div>
              {error.checkErrors.map((ce, i) => (
                <div key={i} className="mt-1">
                  <div className="text-sm">{ce.message}</div>
                  {ce.fixes.map((fixer, j) => (
                    <div key={j} className="flex items-center gap-2 mt-1 ml-4">
                      <div className="text-xs">→ {fixer.label}</div>
                      <AppButton
                        size="xs"
                        onClick={() =>
                          void doFix(fixer.fix, error.patient.patientId)
                        }
                      >
                        Fix
                      </AppButton>
                    </div>
                  ))}
                </div>
              ))}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
