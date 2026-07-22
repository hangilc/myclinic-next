"use client";

import { useState } from "react";
import { setGazouLabel } from "@/lib/api";
import type { ConductEx } from "@/lib/models/conduct-ex";
import AppButton from "@/components/ui-app/AppButton";
import AppInput from "@/components/ui-app/AppInput";

interface LabelEditItemProps {
  conduct: ConductEx;
  onChanged: () => void;
}

export default function LabelEditItem({ conduct, onChanged }: LabelEditItemProps) {
  const [mode, setMode] = useState<"disp" | "edit">("disp");
  const [labelText, setLabelText] = useState(conduct.gazouLabel ?? "");

  async function doEnter() {
    await setGazouLabel({
      conductId: conduct.conductId,
      label: labelText.trim(),
    });
    setMode("disp");
    onChanged();
  }

  if (mode === "edit") {
    return (
      <div className="border border-gray-300 p-2">
        <div className="font-bold mb-2">画像ラベル編集</div>
        <AppInput
          size="sm"
          value={labelText}
          onChange={(e) => setLabelText(e.target.value)}
        />
        <div className="flex items-center justify-end gap-2 mt-2">
          <AppButton size="xs" onClick={() => void doEnter()}>入力</AppButton>
          <AppButton size="xs" variant="outline" onClick={() => setMode("disp")}>キャンセル</AppButton>
        </div>
      </div>
    );
  }

  return (
    <div className="cursor-pointer" onClick={() => { setLabelText(conduct.gazouLabel ?? ""); setMode("edit"); }}>
      <div className="text-sm">{conduct.gazouLabel || "（画像ラベルなし）"}</div>
    </div>
  );
}
