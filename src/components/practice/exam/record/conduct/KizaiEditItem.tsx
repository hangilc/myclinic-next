"use client";

import { useState } from "react";
import { deleteConductKizai } from "@/lib/api";
import type { ConductKizaiEx } from "@/lib/models/conduct-kizai-ex";
import AppButton from "@/components/ui-app/AppButton";

interface KizaiEditItemProps {
  conductKizai: ConductKizaiEx;
  onChanged: () => void;
}

export default function KizaiEditItem({ conductKizai, onChanged }: KizaiEditItemProps) {
  const [mode, setMode] = useState<"disp" | "edit">("disp");

  async function doDelete() {
    if (!window.confirm("この器材を削除していいですか？")) return;
    await deleteConductKizai(conductKizai.conductKizaiId);
    onChanged();
  }

  if (mode === "edit") {
    return (
      <div className="border border-gray-300 p-2">
        <div className="text-sm">{conductKizai.master.name} {conductKizai.amount}{conductKizai.master.unit}</div>
        <div className="flex items-center justify-end gap-2 mt-1">
          <AppButton size="xs" onClick={() => void doDelete()}>削除</AppButton>
          <AppButton size="xs" variant="outline" onClick={() => setMode("disp")}>キャンセル</AppButton>
        </div>
      </div>
    );
  }

  return (
    <div className="cursor-pointer" onClick={() => setMode("edit")}>
      <div className="text-sm">* {conductKizai.master.name} {conductKizai.amount}{conductKizai.master.unit}</div>
    </div>
  );
}
