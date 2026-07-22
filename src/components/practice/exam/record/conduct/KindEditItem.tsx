"use client";

import { useState } from "react";
import { updateConduct } from "@/lib/api";
import {
  CONDUCT_KIND_HIKA_CHUUSHA,
  CONDUCT_KIND_JOUMYAKU_CHUUSHA,
  CONDUCT_KIND_OTHER_CHUUSHA,
  CONDUCT_KIND_GAZOU,
  conductKindToCode,
  conductKindRep,
  type ConductKind,
  type ConductKindCode,
} from "@/lib/models/conduct-kind";
import type { ConductEx } from "@/lib/models/conduct-ex";
import { cn } from "@/lib/utils";
import AppButton from "@/components/ui-app/AppButton";

const kindOptions: { kind: ConductKind; code: ConductKindCode; label: string }[] = [
  { kind: CONDUCT_KIND_HIKA_CHUUSHA, code: 0, label: "皮下・筋肉注射" },
  { kind: CONDUCT_KIND_JOUMYAKU_CHUUSHA, code: 1, label: "静脈注射" },
  { kind: CONDUCT_KIND_OTHER_CHUUSHA, code: 2, label: "その他の注射" },
  { kind: CONDUCT_KIND_GAZOU, code: 3, label: "画像" },
];

interface KindEditItemProps {
  conduct: ConductEx;
  onChanged: () => void;
}

export default function KindEditItem({ conduct, onChanged }: KindEditItemProps) {
  const [mode, setMode] = useState<"disp" | "edit">("disp");
  const [selectedCode, setSelectedCode] = useState<ConductKindCode>(conductKindToCode(conduct.kind));

  async function doEnter() {
    await updateConduct({
      conductId: conduct.conductId,
      visitId: conduct.visitId,
      kindStore: selectedCode,
    });
    setMode("disp");
    onChanged();
  }

  if (mode === "edit") {
    return (
      <div className="border border-gray-300 p-2">
        <div className="font-bold mb-2">処置種類編集</div>
        <div className="flex flex-col">
          {kindOptions.map((opt) => (
            <div
              key={opt.code}
              className={cn(
                "px-2 py-1 cursor-pointer select-none hover:bg-gray-200",
                selectedCode === opt.code && "bg-gray-200"
              )}
              onClick={() => setSelectedCode(opt.code)}
            >
              <div className="text-sm">{opt.label}</div>
            </div>
          ))}
        </div>
        <div className="flex items-center justify-end gap-2 mt-2">
          <AppButton size="xs" onClick={() => void doEnter()}>入力</AppButton>
          <AppButton size="xs" variant="outline" onClick={() => setMode("disp")}>キャンセル</AppButton>
        </div>
      </div>
    );
  }

  return (
    <div className="cursor-pointer" onClick={() => setMode("edit")}>
      <div className="font-bold">[{conductKindRep(conductKindToCode(conduct.kind))}]</div>
    </div>
  );
}
