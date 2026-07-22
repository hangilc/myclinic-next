"use client";

import { useMemo, useState } from "react";
import { Copy } from "lucide-react";
import { calcBmi, insertBmiLine } from "./bmi";
import AppDialog from "@/components/ui-app/AppDialog";
import AppButton from "@/components/ui-app/AppButton";
import AppInput from "@/components/ui-app/AppInput";

async function copyOrAlert(text: string) {
  if (!navigator.clipboard) {
    alert(text);
    return;
  }
  try {
    await navigator.clipboard.writeText(text);
  } catch {
    alert(text);
  }
}

interface BmiDialogProps {
  isOpen: boolean;
  onClose: () => void;
  initHt: string;
  initBw: string;
  content: string;
  onInsert: (newContent: string, caretPos: number) => void;
}

export default function BmiDialog({
  isOpen,
  onClose,
  initHt,
  initBw,
  content,
  onInsert,
}: BmiDialogProps) {
  const [ht, setHt] = useState(initHt);
  const [bw, setBw] = useState(initBw);

  const result = useMemo(() => {
    const htNum = parseFloat(ht);
    const bwNum = parseFloat(bw);
    if (!Number.isFinite(htNum) || htNum <= 0) return null;
    if (!Number.isFinite(bwNum) || bwNum <= 0) return null;
    return calcBmi(htNum, bwNum);
  }, [ht, bw]);

  const resultText = result !== null ? `BMI: ${result.toFixed(1)}` : "";

  return (
    <AppDialog
      open={isOpen}
      onClose={onClose}
      title="BMI 計算"
      className="max-w-sm"
      footer={
        <>
          <AppButton
            size="sm"
            variant="primary"
            disabled={!result}
            onClick={() => {
              if (result === null) return;
              const { text, caretPos } = insertBmiLine(
                content,
                `BMI ${result.toFixed(1)}`
              );
              onInsert(text, caretPos);
              onClose();
            }}
          >
            挿入して閉じる
          </AppButton>
          <AppButton size="sm" variant="outline" onClick={onClose}>閉じる</AppButton>
        </>
      }
    >
      <div className="flex flex-col items-stretch gap-2">
        <div className="flex items-center gap-2">
          <div className="w-[6em] text-sm">身長 (cm)</div>
          <AppInput size="sm" value={ht} onChange={(e) => setHt(e.target.value)} />
        </div>
        <div className="flex items-center gap-2">
          <div className="w-[6em] text-sm">体重 (kg)</div>
          <AppInput size="sm" value={bw} onChange={(e) => setBw(e.target.value)} />
        </div>
        <div className="mt-3 border-t border-gray-200 pt-2">
          {result !== null ? (
            <div className="flex items-center justify-between text-sm">
              <div className="font-mono">{resultText}</div>
              <button
                type="button"
                aria-label="copy"
                className="cursor-pointer"
                onClick={() => void copyOrAlert(resultText)}
              >
                <Copy size={14} />
              </button>
            </div>
          ) : (
            <div className="text-sm text-gray-500">身長 と 体重 を入力してください。</div>
          )}
        </div>
      </div>
    </AppDialog>
  );
}
