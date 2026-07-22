"use client";

import { useCallback, useEffect } from "react";
import { useDiseaseState, useDiseaseDispatch } from "./disease-state";
import { useExamState } from "../exam-state";
import Add from "./Add";
import Current from "./Current";
import Tenki from "./Tenki";
import Edit from "./Edit";
import ShinryouDiseaseNotice from "./ShinryouDiseaseNotice";
import DrugDiseaseNotice from "./DrugDiseaseNotice";
import Drugs from "./Drugs";
import ShinryouDiseases from "./ShinryouDiseases";
import { extractDrugNames } from "@/lib/extract-drug-names";
import { useAppModelEvent } from "@/lib/app-event/use-app-event";
import { getShinryouEx } from "@/lib/api";
import type { AppEventKind } from "@/lib/app-event/app-event";
import type { Shinryou } from "@/lib/models/shinryou";
import type { Text as TextModel } from "@/lib/models/text";
import type { Disease as DiseaseModel } from "@/lib/models/disease";
import type { VisitEx } from "@/lib/models/visit-ex";
import AppLink from "@/components/ui-app/AppLink";

// The "checking date" is the date of the most recent visit in the loaded
// list — matches the legacy myclinic-ts behavior. When the user is reviewing
// a visit from a past day, the notice still applies to that day's data.
function pickCheckingDate(visits: VisitEx[]): string | null {
  if (visits.length === 0) return null;
  let latest = visits[0].visitedAt;
  for (const v of visits) {
    if (v.visitedAt > latest) latest = v.visitedAt;
  }
  return latest.substring(0, 10);
}

function useCheckingDateVisitIds(visits: VisitEx[]): Set<number> {
  const checkingDate = pickCheckingDate(visits);
  const ids = new Set<number>();
  if (!checkingDate) return ids;
  for (const visit of visits) {
    if (visit.visitedAt.substring(0, 10) === checkingDate) {
      ids.add(visit.visitId);
    }
  }
  return ids;
}

function findShinryouName(visits: VisitEx[], shinryouId: number): string | null {
  for (const visit of visits) {
    for (const s of visit.shinryouList) {
      if (s.shinryouId === shinryouId) {
        return s.master.name;
      }
    }
  }
  return null;
}

function getCheckingDateVisitData(visits: VisitEx[]): {
  shinryouNames: string[];
  drugNames: string[];
  date: string | null;
} {
  const checkingDate = pickCheckingDate(visits);
  const shinryouNames: string[] = [];
  const texts: VisitEx["texts"] = [];
  if (checkingDate) {
    for (const visit of visits) {
      if (visit.visitedAt.substring(0, 10) === checkingDate) {
        for (const s of visit.shinryouList) {
          shinryouNames.push(s.master.name);
        }
        texts.push(...visit.texts);
      }
    }
  }
  const drugNames = extractDrugNames(texts);
  return { shinryouNames, drugNames, date: checkingDate };
}

export default function Disease() {
  const examState = useExamState();
  const state = useDiseaseState();
  const dispatch = useDiseaseDispatch();

  useEffect(() => {
    const patientId = examState.currentPatient?.patientId ?? 0;
    const { shinryouNames, drugNames, date } = getCheckingDateVisitData(examState.visits);
    // Re-init when the patient changes OR when the most-recent visit date
    // changes (e.g. after a visit is added/removed).
    if (patientId !== state.patientId || date !== state.checkingDate) {
      void dispatch({ type: "init", patientId, shinryouNames, drugNames, checkingDate: date });
    }
  }, [
    examState.currentPatient,
    state.patientId,
    state.checkingDate,
    examState.visits,
    dispatch,
  ]);

  const checkingDateVisitIds = useCheckingDateVisitIds(examState.visits);

  const handleShinryou = useCallback(
    (kind: AppEventKind, data: Shinryou) => {
      if (!checkingDateVisitIds.has(data.visitId)) return;
      if (kind === "created") {
        getShinryouEx(data.shinryouId).then((ex) => {
          void dispatch({ type: "add-shinryou-name", name: ex.master.name });
        }).catch(() => {/* shinryou may have been deleted already */});
      } else if (kind === "deleted") {
        const name = findShinryouName(examState.visits, data.shinryouId);
        if (name) {
          void dispatch({ type: "remove-shinryou-name", name });
        }
      }
    },
    [checkingDateVisitIds, examState.visits, dispatch]
  );

  useAppModelEvent("shinryou", handleShinryou);

  const handleText = useCallback(
    (kind: AppEventKind, data: TextModel) => {
      if (!checkingDateVisitIds.has(data.visitId)) return;
      if (kind === "created" || kind === "updated" || kind === "deleted") {
        // Re-derive drug names from texts on the same date as the
        // checking-date visits, plus/minus the changed text.
        const checkingDate = pickCheckingDate(examState.visits);
        const texts: VisitEx["texts"] = [];
        if (checkingDate) {
          for (const visit of examState.visits) {
            if (visit.visitedAt.substring(0, 10) === checkingDate) {
              texts.push(...visit.texts);
            }
          }
        }
        if (kind === "created" || kind === "updated") {
          // The text may not be in examState.visits yet; add/replace it
          const idx = texts.findIndex((t) => t.textId === data.textId);
          if (idx >= 0) {
            texts[idx] = data;
          } else {
            texts.push(data);
          }
        } else {
          // deleted: remove it
          const idx = texts.findIndex((t) => t.textId === data.textId);
          if (idx >= 0) {
            texts.splice(idx, 1);
          }
        }
        const drugNames = extractDrugNames(texts);
        void dispatch({ type: "update-drug-names", drugNames });
      }
    },
    [checkingDateVisitIds, examState.visits, dispatch]
  );

  useAppModelEvent("text", handleText);

  const handleDisease = useCallback(
    (_kind: AppEventKind, data: DiseaseModel) => {
      // Reload the disease list when a disease is created/updated/deleted for
      // the patient currently loaded here. Covers diseases entered outside this
      // component (e.g. the rcpt-validation 修正 fixer), which write to the DB
      // and reload ExamState but never touch DiseaseState.
      if (data.patientId !== state.patientId) return;
      void dispatch({ type: "reload-current" });
    },
    [state.patientId, dispatch]
  );

  useAppModelEvent("disease", handleDisease);

  return (
    <div className="border border-[gray] rounded-md mb-2.5 p-2.5">
      <div className="font-bold">病名</div>
      <div className="mt-1.5">
        {state.mode === "current" && <Current />}
        {state.mode === "add" && <Add />}
        {state.mode === "tenki" && <Tenki />}
        {state.mode === "edit" && <Edit />}
        {state.mode === "drugs" && <Drugs />}
        {state.mode === "shinryou" && <ShinryouDiseases />}
      </div>
      <ShinryouDiseaseNotice />
      <DrugDiseaseNotice />
      <div className="mt-1.5 border-t border-[#ccc] pt-1.5">
        <AppLink onClick={() => void dispatch({ type: "set-mode", mode: "current" })}>現行</AppLink>{" "}
        <AppLink onClick={() => void dispatch({ type: "set-mode", mode: "add" })}>追加</AppLink>{" "}
        <AppLink onClick={() => void dispatch({ type: "set-mode", mode: "tenki" })}>転機</AppLink>{" "}
        <AppLink onClick={() => void dispatch({ type: "set-mode", mode: "edit" })}>編集</AppLink>{" "}
        <AppLink onClick={() => void dispatch({ type: "set-mode", mode: "drugs" })}>薬剤</AppLink>{" "}
        <AppLink onClick={() => void dispatch({ type: "set-mode", mode: "shinryou" })}>診療</AppLink>
      </div>
    </div>
  );
}
