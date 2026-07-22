"use client";

import { useState } from "react";
import type { VisitEx } from "@/lib/models/visit-ex";
import type { Text } from "@/lib/models/text";
import type { PrescInfoData } from "@/lib/denshi-shohou/presc-info";
import { initPrescInfoDataFromVisitId } from "@/lib/denshi-shohou/visit-shohou";
import { enterText } from "@/lib/api";
import DenshiEditorDialog from "@/components/denshi-shohou-editor/DenshiEditorDialog";
import { init as denshiEditorInit, setTitle as denshiEditorSetTitle } from "@/components/denshi-shohou-editor/denshi-editor-store";
import { validatePrescInfoForSaving } from "@/lib/denshi-shohou/validate-denshi-shohou";
import { DateWrapper } from "@/lib/date-wrapper";
import { useExamDispatch, useExamState } from "../exam-state";
import AppLink from "@/components/ui-app/AppLink";


interface RecordLeftColumnMenuProps {
  visit: VisitEx;
  onNewText: () => void;
}

export default function RecordLeftColumnMenu({
  visit,
  onNewText,
}: RecordLeftColumnMenuProps) {
  const [showShohouEditor, setShowShohouEditor] = useState(false);
  const dispatch = useExamDispatch();
  const { currentVisitId, kensaData } = useExamState();

  async function doPasteKensa() {
    if (!kensaData || kensaData.patientId !== visit.patient.patientId) return;
    const newText: Text = {
      textId: 0,
      visitId: visit.visitId,
      content: kensaData.text,
    };
    const entered = await enterText(newText);
    await dispatch({ type: "append-text", text: entered });
    await dispatch({ type: "set-kensa-data", data: null });
  }

  async function doNewShohou() {
    const visitDate = DateWrapper.from(visit.visitedAt).asSqlDate();
    const today = DateWrapper.today().asSqlDate();
    if (visitDate !== today) {
      if (!confirm("本日の処方ではありませんが、新規処方を実行しますか？")) {
        return;
      }
    }
    try {
      const data: PrescInfoData = await initPrescInfoDataFromVisitId(visit.visitId);
      await denshiEditorInit(data);
      denshiEditorSetTitle("新規電子処方");
      setShowShohouEditor(true);
    } catch (ex) {
      const message = ex instanceof Error ? ex.message : String(ex);
      alert(message);
    }
  }

  async function handleShohouEnter(presc: PrescInfoData) {
    const memo = JSON.stringify({
      kind: "shohou",
      shohou: presc,
      prescriptionId: undefined,
    });
    const newText: Text = {
      textId: 0,
      visitId: visit.visitId,
      content: "",
      memo,
    };
    const entered = await enterText(newText);
    await dispatch({ type: "append-text", text: entered })
    if( visit.visitId === currentVisitId ){
      await dispatch({ type: "add-to-new-presc", textId: entered.textId });
    }
    setShowShohouEditor(false);
  }

  return (
    <>
      <div className="flex items-center gap-3 select-none">
        <AppLink onClick={onNewText}>新規文章</AppLink>
        <AppLink onClick={() => void doNewShohou()}>新規処方</AppLink>
        <AppLink onClick={() => void doPasteKensa()}>検査貼付</AppLink>
      </div>
      {showShohouEditor && (
        <DenshiEditorDialog
          patientId={visit.patient.patientId}
          // validate={validatePrescInfoForSaving}
          onEnter={handleShohouEnter}
          onCancel={() => setShowShohouEditor(false)}
        />
      )}
    </>
  );
}
