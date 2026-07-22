"use client";

import { FormEvent, useState } from "react";
import { enterConductKizai, searchKizaiMaster } from "@/lib/api";
import type { KizaiMaster } from "@/lib/models/kizai-master";
import { cn } from "@/lib/utils";
import AppButton from "@/components/ui-app/AppButton";
import AppInput from "@/components/ui-app/AppInput";

interface AddKizaiFormProps {
  conductId: number;
  visitedAt: string;
  onEntered: () => void;
  onClose: () => void;
}

export default function AddKizaiForm({ conductId, visitedAt, onEntered, onClose }: AddKizaiFormProps) {
  const [searchText, setSearchText] = useState("");
  const [result, setResult] = useState<KizaiMaster[]>([]);
  const [selected, setSelected] = useState<KizaiMaster | null>(null);
  const [amountValue, setAmountValue] = useState("1");

  async function doSearch(e?: FormEvent) {
    e?.preventDefault();
    const t = searchText.trim();
    if (t !== "") {
      const masters = await searchKizaiMaster(t, visitedAt);
      setResult(masters);
      setSelected(null);
    }
  }

  async function doEnter() {
    if (selected == null) return;
    const amount = parseFloat(amountValue.trim());
    if (isNaN(amount)) {
      window.alert("用量の入力が数字でありません。");
      return;
    }
    await enterConductKizai({
      conductKizaiId: 0,
      conductId,
      kizaicode: selected.kizaicode,
      amount,
    });
    onEntered();
  }

  return (
    <div className="border border-gray-300 p-2 my-1">
      <div className="font-bold mb-2">器材追加</div>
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
              key={m.kizaicode}
              className={cn(
                "px-2 py-1 cursor-pointer select-none hover:bg-gray-200",
                selected?.kizaicode === m.kizaicode && "bg-gray-200"
              )}
              onClick={() => setSelected(m)}
            >
              <div className="text-sm">{m.name}</div>
            </div>
          ))}
        </div>
      </div>
      <div className="flex items-center gap-2 mt-1 text-sm">
        <div>用量：</div>
        <AppInput size="sm" className="w-[6em]" value={amountValue} onChange={(e) => setAmountValue(e.target.value)} />
        <div>{selected?.unit ?? ""}</div>
      </div>
      <div className="flex items-center justify-end gap-2 mt-2">
        <AppButton size="xs" onClick={() => void doEnter()} disabled={selected == null}>入力</AppButton>
        <AppButton size="xs" variant="outline" onClick={onClose}>閉じる</AppButton>
      </div>
    </div>
  );
}
