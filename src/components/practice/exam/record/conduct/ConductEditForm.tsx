"use client";

import { useState } from "react";
import { deleteConductEx } from "@/lib/api";
import type { ConductEx } from "@/lib/models/conduct-ex";
import type { VisitEx } from "@/lib/models/visit-ex";
import KindEditItem from "./KindEditItem";
import LabelEditItem from "./LabelEditItem";
import ShinryouEditItem from "./ShinryouEditItem";
import DrugEditItem from "./DrugEditItem";
import KizaiEditItem from "./KizaiEditItem";
import AddShinryouForm from "./AddShinryouForm";
import AddDrugForm from "./AddDrugForm";
import AddKizaiForm from "./AddKizaiForm";
import AppButton from "@/components/ui-app/AppButton";
import AppLink from "@/components/ui-app/AppLink";

interface ConductEditFormProps {
  conduct: ConductEx;
  visit: VisitEx;
  onDeleted: () => void;
  onChanged: () => void;
  onCancel: () => void;
}

export default function ConductEditForm({
  conduct,
  visit,
  onDeleted,
  onChanged,
  onCancel,
}: ConductEditFormProps) {
  const [addMode, setAddMode] = useState<"none" | "shinryou" | "drug" | "kizai">("none");

  async function doDelete() {
    if (!window.confirm("この処置を削除していいですか？")) {
      return;
    }
    try {
      await deleteConductEx(conduct.conductId);
      onDeleted();
    } catch (e) {
      const message = e instanceof Error ? e.message : "削除に失敗しました。";
      window.alert(message);
    }
  }

  return (
    <div className="border border-gray-400 p-2">
      <div className="flex flex-col gap-1">
        <div className="flex items-center gap-3 text-sm">
          <AppLink onClick={() => setAddMode("shinryou")}>診療行為追加</AppLink>
          <AppLink onClick={() => setAddMode("drug")}>薬剤追加</AppLink>
          <AppLink onClick={() => setAddMode("kizai")}>器材追加</AppLink>
        </div>
        {addMode === "shinryou" && (
          <AddShinryouForm
            conductId={conduct.conductId}
            visitedAt={visit.visitedAt}
            onEntered={() => { setAddMode("none"); onChanged(); }}
            onClose={() => setAddMode("none")}
          />
        )}
        {addMode === "drug" && (
          <AddDrugForm
            conductId={conduct.conductId}
            visitedAt={visit.visitedAt}
            onEntered={() => { setAddMode("none"); onChanged(); }}
            onClose={() => setAddMode("none")}
          />
        )}
        {addMode === "kizai" && (
          <AddKizaiForm
            conductId={conduct.conductId}
            visitedAt={visit.visitedAt}
            onEntered={() => { setAddMode("none"); onChanged(); }}
            onClose={() => setAddMode("none")}
          />
        )}
        <KindEditItem conduct={conduct} onChanged={onChanged} />
        <LabelEditItem conduct={conduct} onChanged={onChanged} />
        {conduct.shinryouList.map((s) => (
          <ShinryouEditItem key={s.conductShinryouId} conductShinryou={s} onChanged={onChanged} />
        ))}
        {conduct.drugs.map((d) => (
          <DrugEditItem key={d.conductDrugId} conductDrug={d} onChanged={onChanged} />
        ))}
        {conduct.kizaiList.map((k) => (
          <KizaiEditItem key={k.conductKizaiId} conductKizai={k} onChanged={onChanged} />
        ))}
        <div className="flex items-center gap-2">
          <AppButton size="xs" onClick={() => void doDelete()}>
            削除
          </AppButton>
          <AppButton size="xs" variant="outline" onClick={onCancel}>
            閉じる
          </AppButton>
        </div>
      </div>
    </div>
  );
}
