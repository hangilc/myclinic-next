"use client";

import { useEffect, useState } from "react";
import { getConfig, setConfig } from "@/lib/api";
import AppDialog from "@/components/ui-app/AppDialog";
import AppButton from "@/components/ui-app/AppButton";
import AppInput from "@/components/ui-app/AppInput";

interface CashierHokengaiDialogProps {
  isOpen: boolean;
  onClose: () => void;
  onEnter: (name: string) => void;
}

export default function CashierHokengaiDialog({
  isOpen,
  onClose,
  onEnter,
}: CashierHokengaiDialogProps) {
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

  async function handleEnter() {
    if (name && !history.includes(name)) {
      const newHistory = [...history, name];
      setHistory(newHistory);
      await setConfig("hokengai-history", newHistory);
    }
    onEnter(name);
  }

  return (
    <AppDialog
      open={isOpen}
      onClose={onClose}
      title="自費保険外項目"
      className="max-w-sm"
    >
      <div className="flex items-center gap-2">
        <AppInput
          size="sm"
          value={name}
          onChange={(e) => setName(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter") void handleEnter();
          }}
        />
        <AppButton size="sm" onClick={() => void handleEnter()}>
          入力
        </AppButton>
        <AppButton size="sm" variant="outline" onClick={onClose}>
          キャンセル
        </AppButton>
      </div>
      {history.length > 0 && (
        <div className="mt-3 max-h-[300px] overflow-y-auto">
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
