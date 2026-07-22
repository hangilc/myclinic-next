"use client";

import { useEffect, useState } from "react";
import { getConfig, setConfig } from "@/lib/api";
import AppDialog from "@/components/ui-app/AppDialog";
import AppButton from "@/components/ui-app/AppButton";
import AppInput from "@/components/ui-app/AppInput";

interface HokengaiListDialogProps {
  isOpen: boolean;
  onClose: () => void;
  items: string[];
  onAdd: (name: string) => Promise<void>;
  onRemove: (index: number) => Promise<void>;
}

export default function HokengaiListDialog({
  isOpen,
  onClose,
  items,
  onAdd,
  onRemove,
}: HokengaiListDialogProps) {
  const [name, setName] = useState("");
  const [history, setHistory] = useState<string[]>([]);

  useEffect(() => {
    if (!isOpen) return;
    setName("");
    void (async () => {
      const data = await getConfig("hokengai-history");
      if (Array.isArray(data)) {
        setHistory(data as string[]);
      }
    })();
  }, [isOpen]);

  async function handleAdd() {
    if (!name) return;
    if (!history.includes(name)) {
      const newHistory = [...history, name];
      setHistory(newHistory);
      await setConfig("hokengai-history", newHistory);
    }
    await onAdd(name);
    setName("");
  }

  return (
    <AppDialog
      open={isOpen}
      onClose={onClose}
      title="自費保険外項目"
      className="max-w-sm"
      footer={
        <AppButton size="sm" variant="outline" onClick={onClose}>
          閉じる
        </AppButton>
      }
    >
      {items.length > 0 ? (
        <div className="mb-3">
          {items.map((item, i) => (
            <div key={`${i}-${item}`} className="flex items-center gap-2 py-1">
              <div className="text-sm flex-1">{item}</div>
              <button
                type="button"
                aria-label="削除"
                className="text-sm px-1 rounded hover:bg-gray-100"
                onClick={() => void onRemove(i)}
              >
                ×
              </button>
            </div>
          ))}
        </div>
      ) : (
        <div className="text-sm text-gray-500 mb-3">（項目なし）</div>
      )}
      <div className="flex items-center gap-2">
        <AppInput
          size="sm"
          value={name}
          onChange={(e) => setName(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter") void handleAdd();
          }}
        />
        <AppButton size="sm" onClick={() => void handleAdd()}>
          追加
        </AppButton>
      </div>
      {history.length > 0 && (
        <div className="mt-3 max-h-[200px] overflow-y-auto">
          {history.map((h) => (
            <div
              key={h}
              className="text-sm cursor-pointer hover:bg-gray-100 px-1"
              onClick={() => setName(h)}
            >
              {h}
            </div>
          ))}
        </div>
      )}
    </AppDialog>
  );
}
