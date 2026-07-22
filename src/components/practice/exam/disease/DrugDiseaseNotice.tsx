"use client";

import { useState } from "react";
import { useDiseaseState, useDiseaseDispatch } from "./disease-state";
import {
  fixFullName,
  parseDrugDiseases,
  type DrugDisease,
  type DrugDiseaseFix,
} from "@/lib/drug-disease";
import { enterDiseaseByNames } from "@/lib/enter-disease-by-names";
import { getConfig, setConfig } from "@/lib/api";
import EditDrugDiseaseDialog from "./EditDrugDiseaseDialog";
import SelectDiseaseForDrugDialog from "./SelectDiseaseForDrugDialog";
import AppButton from "@/components/ui-app/AppButton";

export default function DrugDiseaseNotice() {
  const { drugsWithoutMatchingDisease, patientId, checkingDate } = useDiseaseState();
  const dispatch = useDiseaseDispatch();
  const [addTarget, setAddTarget] = useState<string | null>(null);
  const [selectTarget, setSelectTarget] = useState<string | null>(null);

  if (drugsWithoutMatchingDisease.length === 0) return null;

  async function doFix(fix: DrugDiseaseFix) {
    if (!checkingDate) return;
    const result = await enterDiseaseByNames(
      patientId,
      checkingDate,
      fix.name,
      [...fix.pre, ...fix.post]
    );
    if (typeof result === "string") {
      alert(result);
      return;
    }
    await dispatch({ type: "reload-current" });
  }

  // 病名追加: append a new drug-disease rule to config; if it has a fix,
  // also register the disease for the patient.
  async function handleAddEnter(dd: DrugDisease) {
    const raw = await getConfig("drug-disease");
    const cur = parseDrugDiseases(raw);
    await setConfig("drug-disease", [...cur, dd]);
    if (dd.fix && checkingDate) {
      const result = await enterDiseaseByNames(
        patientId,
        checkingDate,
        dd.fix.name,
        [...dd.fix.pre, ...dd.fix.post]
      );
      if (typeof result === "string") {
        alert(result);
      }
      await dispatch({ type: "reload-current" });
    } else {
      await dispatch({ type: "check-drugs" });
    }
  }

  // 病名選択: append a new drug-disease rule that points at one of the
  // patient's existing diseases — no new disease is registered.
  async function handleSelectEnter(dd: DrugDisease) {
    const raw = await getConfig("drug-disease");
    const cur = parseDrugDiseases(raw);
    await setConfig("drug-disease", [...cur, dd]);
    await dispatch({ type: "check-drugs" });
  }

  return (
    <div>
      {drugsWithoutMatchingDisease.map((d, i) => (
        <div
          key={i}
          className="text-[12px] text-[red] border border-[red] rounded-[4px] my-1 p-1"
        >
          <div>{d.name}</div>
          {d.fixes.map((fix, j) => (
            <div key={j} className="mt-1">
              <span className="text-[#2f855a]">{fixFullName(fix)}</span>{" "}
              <AppButton size="xs" onClick={() => void doFix(fix)}>
                fix
              </AppButton>
            </div>
          ))}
          <div className="flex items-center gap-1 mt-1">
            <AppButton size="xs" onClick={() => setAddTarget(d.name)}>
              病名追加
            </AppButton>
            <AppButton size="xs" onClick={() => setSelectTarget(d.name)}>
              病名選択
            </AppButton>
          </div>
        </div>
      ))}
      {addTarget !== null && (
        <EditDrugDiseaseDialog
          isOpen={true}
          onClose={() => setAddTarget(null)}
          item={{ drugName: addTarget, diseaseName: "", fix: undefined }}
          title="薬剤病名の追加"
          onEnter={handleAddEnter}
        />
      )}
      {selectTarget !== null && (
        <SelectDiseaseForDrugDialog
          isOpen={true}
          onClose={() => setSelectTarget(null)}
          drugName={selectTarget}
          onEnter={handleSelectEnter}
        />
      )}
    </div>
  );
}
