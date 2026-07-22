"use client";

import { useState } from "react";
import { deleteConductShinryou } from "@/lib/api";
import type { ConductShinryouEx } from "@/lib/models/conduct-shinryou-ex";
import ShinryouMemoEditDialog from "./ShinryouMemoEditDialog";
import AppButton from "@/components/ui-app/AppButton";
import AppLink from "@/components/ui-app/AppLink";

interface ShinryouEditItemProps {
  conductShinryou: ConductShinryouEx;
  onChanged: () => void;
}

export default function ShinryouEditItem({ conductShinryou, onChanged }: ShinryouEditItemProps) {
  const [mode, setMode] = useState<"disp" | "edit">("disp");
  const [showMemoDialog, setShowMemoDialog] = useState(false);

  async function doDelete() {
    if (!window.confirm("この診療行為を削除していいですか？")) return;
    await deleteConductShinryou(conductShinryou.conductShinryouId);
    onChanged();
  }

  if (mode === "edit") {
    return (
      <>
        <div className="border border-gray-300 p-2">
          <div className="text-sm">{conductShinryou.master.name}</div>
          {conductShinryou.memo && Object.keys(conductShinryou.memo).length > 0 ? (
            <div className="text-xs text-gray-600">
              {JSON.stringify(conductShinryou.memo)}
            </div>
          ) : null}
          <div className="flex items-center justify-end gap-2 mt-1">
            <AppLink className="text-sm" onClick={() => setShowMemoDialog(true)}>
              メモ
            </AppLink>
            <AppButton size="xs" onClick={() => void doDelete()}>削除</AppButton>
            <AppButton size="xs" variant="outline" onClick={() => setMode("disp")}>キャンセル</AppButton>
          </div>
        </div>
        <ShinryouMemoEditDialog
          isOpen={showMemoDialog}
          onClose={() => setShowMemoDialog(false)}
          shinryou={conductShinryou}
          onUpdated={onChanged}
        />
      </>
    );
  }

  return (
    <div className="cursor-pointer" onClick={() => setMode("edit")}>
      <div className="text-sm">
        * {conductShinryou.master.name}
        {conductShinryou.memo && Object.keys(conductShinryou.memo).length > 0 ? (
          <span className="text-xs text-gray-600 ml-1">
            [{JSON.stringify(conductShinryou.memo)}]
          </span>
        ) : null}
      </div>
    </div>
  );
}
