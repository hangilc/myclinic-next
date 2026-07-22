"use client";

import { useState } from "react";
import { deleteConductDrug } from "@/lib/api";
import type { ConductDrugEx } from "@/lib/models/conduct-drug-ex";
import AppButton from "@/components/ui-app/AppButton";

interface DrugEditItemProps {
  conductDrug: ConductDrugEx;
  onChanged: () => void;
}

export default function DrugEditItem({ conductDrug, onChanged }: DrugEditItemProps) {
  const [mode, setMode] = useState<"disp" | "edit">("disp");

  async function doDelete() {
    if (!window.confirm("この薬剤を削除していいですか？")) return;
    await deleteConductDrug(conductDrug.conductDrugId);
    onChanged();
  }

  if (mode === "edit") {
    return (
      <div className="border border-gray-300 p-2">
        <div className="text-sm">{conductDrug.master.name} {conductDrug.amount}{conductDrug.master.unit}</div>
        <div className="flex items-center justify-end gap-2 mt-1">
          <AppButton size="xs" onClick={() => void doDelete()}>削除</AppButton>
          <AppButton size="xs" variant="outline" onClick={() => setMode("disp")}>キャンセル</AppButton>
        </div>
      </div>
    );
  }

  return (
    <div className="cursor-pointer" onClick={() => setMode("edit")}>
      <div className="text-sm">* {conductDrug.master.name} {conductDrug.amount}{conductDrug.master.unit}</div>
    </div>
  );
}
