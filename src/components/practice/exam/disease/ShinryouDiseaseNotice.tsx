"use client";

import { useState } from "react";
import { getConfig, setConfig } from "@/lib/api";
import { useDiseaseState, useDiseaseDispatch } from "./disease-state";
import {
  createId,
  parseShinryouDiseases,
  type Fix,
  type ShinryouDisease,
} from "@/lib/shinryou-disease";
import EditShinryouDiseaseDialog from "./EditShinryouDiseaseDialog";
import AppButton from "@/components/ui-app/AppButton";

export default function ShinryouDiseaseNotice() {
  const { shinryouWithoutMatchingDisease } = useDiseaseState();
  const dispatch = useDiseaseDispatch();
  const [editTarget, setEditTarget] = useState<ShinryouDisease | null>(null);

  if (shinryouWithoutMatchingDisease.length === 0) return null;

  async function doFix(fix: Fix) {
    await fix.exec();
    await dispatch({ type: "reload-current" });
  }

  function doAddDiseaseForShinryou(name: string) {
    setEditTarget({
      id: createId(),
      shinryouName: name,
      kind: "disease-check",
      diseaseName: "",
    });
  }

  async function handleEditEnter(item: ShinryouDisease) {
    const raw = await getConfig("shinryou-disease");
    const cur = parseShinryouDiseases(raw);
    await setConfig("shinryou-disease", [...cur, item]);
    setEditTarget(null);
    await dispatch({ type: "check-shinryou" });
  }

  return (
    <div>
      {shinryouWithoutMatchingDisease.map((s, i) => (
        <div
          key={i}
          className="text-[12px] text-[red] border border-[red] rounded-[4px] my-1 p-1"
        >
          <div>{s.name}</div>
          {s.fixes.map((fix, j) => (
            <div key={j} className="mt-1">
              <span className="text-[#2f855a]">{fix.label}</span>{" "}
              <AppButton size="xs" onClick={() => void doFix(fix)}>
                fix
              </AppButton>
            </div>
          ))}
          <div className="mt-1">
            <AppButton size="xs" onClick={() => doAddDiseaseForShinryou(s.name)}>
              病名追加
            </AppButton>
          </div>
        </div>
      ))}
      {editTarget && (
        <EditShinryouDiseaseDialog
          isOpen={true}
          onClose={() => setEditTarget(null)}
          orig={editTarget}
          title="診療行為病名の追加"
          onEnter={handleEditEnter}
        />
      )}
    </div>
  );
}
