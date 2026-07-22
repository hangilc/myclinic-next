"use client";

import { FormEvent, useState } from "react";
import { enterConductShinryou, searchShinryouMaster } from "@/lib/api";
import type { ShinryouMaster } from "@/lib/models/shinryou-master";
import { cn } from "@/lib/utils";
import AppButton from "@/components/ui-app/AppButton";
import AppInput from "@/components/ui-app/AppInput";

interface AddShinryouFormProps {
  conductId: number;
  visitedAt: string;
  onEntered: () => void;
  onClose: () => void;
}

export default function AddShinryouForm({ conductId, visitedAt, onEntered, onClose }: AddShinryouFormProps) {
  const [searchText, setSearchText] = useState("");
  const [result, setResult] = useState<ShinryouMaster[]>([]);
  const [selected, setSelected] = useState<ShinryouMaster | null>(null);

  async function doSearch(e?: FormEvent) {
    e?.preventDefault();
    const t = searchText.trim();
    if (t !== "") {
      const masters = await searchShinryouMaster(t, visitedAt);
      setResult(masters);
      setSelected(null);
    }
  }

  async function doEnter() {
    if (selected == null) return;
    await enterConductShinryou({
      conductShinryouId: 0,
      conductId,
      shinryoucode: selected.shinryoucode,
    });
    onEntered();
  }

  return (
    <div className="border border-gray-300 p-2 my-1">
      <div className="font-bold mb-2">診療行為追加</div>
      <form onSubmit={(e) => void doSearch(e)}>
        <div className="flex items-center gap-2">
          <AppInput size="sm" value={searchText} onChange={(e) => setSearchText(e.target.value)} />
          <AppButton type="submit" size="xs">検索</AppButton>
        </div>
      </form>
      <div className="h-[6em] overflow-y-auto mt-1 border rounded-sm">
        <div className="flex flex-col">
          {result.map((m) => (
            <div
              key={m.shinryoucode}
              className={cn(
                "px-2 py-1 cursor-pointer select-none hover:bg-gray-200",
                selected?.shinryoucode === m.shinryoucode && "bg-gray-200"
              )}
              onClick={() => setSelected(m)}
            >
              <div className="text-sm">{m.name}</div>
            </div>
          ))}
        </div>
      </div>
      <div className="flex items-center justify-end gap-2 mt-2">
        <AppButton size="xs" onClick={() => void doEnter()} disabled={selected == null}>入力</AppButton>
        <AppButton size="xs" variant="outline" onClick={onClose}>閉じる</AppButton>
      </div>
    </div>
  );
}
