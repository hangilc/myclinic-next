"use client";

import { useState } from "react";
import type { ConductEx } from "@/lib/models/conduct-ex";
import type { VisitEx } from "@/lib/models/visit-ex";
import { ConductExWrapper } from "@/lib/wrappers/conduct-ex-wrapper";
import { ConductDrugExWrapper } from "@/lib/wrappers/conduct-drug-ex-wrapper";
import { ConductKizaiExWrapper } from "@/lib/wrappers/conduct-kizai-ex-wrapper";
import { useExamDispatch } from "@/components/practice/exam/exam-state";
import ConductEditForm from "@/components/practice/exam/record/conduct/ConductEditForm";

interface RecordConductItemProps {
  conduct: ConductEx;
  visit: VisitEx;
}

export default function RecordConductItem({ conduct, visit }: RecordConductItemProps) {
  const [mode, setMode] = useState<"disp" | "edit">("disp");
  const dispatch = useExamDispatch();
  const wrapper = ConductExWrapper.fromModel(conduct);

  if (mode === "edit") {
    return (
      <ConductEditForm
        conduct={conduct}
        visit={visit}
        onDeleted={() => {
          setMode("disp");
          void dispatch({ type: "reload-visit", visitId: conduct.visitId });
        }}
        onChanged={() => {
          void dispatch({ type: "reload-visit", visitId: conduct.visitId });
        }}
        onCancel={() => setMode("disp")}
      />
    );
  }

  return (
    <div className="flex flex-col cursor-pointer" onClick={() => setMode("edit")}>
      <div>[{wrapper.kindRep()}]</div>
      <div>{conduct.gazouLabel ?? ""}</div>
      {conduct.shinryouList.map((shinryou) => (
        <div key={shinryou.conductShinryouId}>* {shinryou.master.name}</div>
      ))}
      {conduct.drugs.map((drug) => (
        <div key={drug.conductDrugId}>* {ConductDrugExWrapper.fromModel(drug).rep()}</div>
      ))}
      {conduct.kizaiList.map((kizai) => (
        <div key={kizai.conductKizaiId}>* {ConductKizaiExWrapper.fromModel(kizai).rep()}</div>
      ))}
    </div>
  );
}
