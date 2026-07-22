"use client";

import { useMemo, useState } from "react";
import { Copy } from "lucide-react";
import {
  calcEgfrCkdEpi2021,
  calcEgfrJsn,
  type Sex,
} from "./egfr";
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

interface EgfrDialogProps {
  isOpen: boolean;
  onClose: () => void;
  initCr: string;
  initAge: string;
  initSex: Sex;
}

export default function EgfrDialog({
  isOpen,
  onClose,
  initCr,
  initAge,
  initSex,
}: EgfrDialogProps) {
  const [cr, setCr] = useState(initCr);
  const [age, setAge] = useState(initAge);
  const [sex, setSex] = useState<Sex>(initSex);

  const result = useMemo(() => {
    const crNum = parseFloat(cr);
    const ageNum = parseFloat(age);
    if (!Number.isFinite(crNum) || crNum <= 0) return null;
    if (!Number.isFinite(ageNum) || ageNum <= 0) return null;
    return {
      jsn: calcEgfrJsn(crNum, ageNum, sex),
      ckdEpi: calcEgfrCkdEpi2021(crNum, ageNum, sex),
    };
  }, [cr, age, sex]);

  return (
    <AppDialog
      open={isOpen}
      onClose={onClose}
      title="eGFR 計算"
      className="max-w-sm"
      footer={
        <>
          <AppButton
            size="sm"
            variant="primary"
            disabled={!result}
            onClick={async () => {
              if (!result) return;
              await copyOrAlert(
                `eGFR: ${result.jsn.toFixed(1)} (JSN), ${result.ckdEpi.toFixed(1)} (CKD-EPI 2021).`
              );
              onClose();
            }}
          >
            コピーして閉じる
          </AppButton>
          <AppButton size="sm" variant="outline" onClick={onClose}>閉じる</AppButton>
        </>
      }
    >
      <div className="flex flex-col items-stretch gap-2">
        <div className="flex items-center gap-2">
          <div className="w-[6em] text-sm">Cr (mg/dL)</div>
          <AppInput size="sm" value={cr} onChange={(e) => setCr(e.target.value)} />
        </div>
        <div className="flex items-center gap-2">
          <div className="w-[6em] text-sm">年齢</div>
          <AppInput size="sm" value={age} onChange={(e) => setAge(e.target.value)} />
        </div>
        <div className="flex items-center gap-2">
          <div className="w-[6em] text-sm">性別</div>
          <div className="flex items-center gap-3">
            <label>
              <input type="radio" checked={sex === "M"} onChange={() => setSex("M")} />{" "}
              男
            </label>
            <label>
              <input type="radio" checked={sex === "F"} onChange={() => setSex("F")} />{" "}
              女
            </label>
          </div>
        </div>
        <div className="mt-3 border-t border-gray-200 pt-2">
          {result ? (
            <div className="flex items-center justify-between text-sm">
              <div className="font-mono">
                {`eGFR: ${result.jsn.toFixed(1)} (JSN), ${result.ckdEpi.toFixed(1)} (CKD-EPI 2021).`}
              </div>
              <button
                type="button"
                aria-label="copy"
                className="cursor-pointer"
                onClick={() =>
                  void copyOrAlert(
                    `eGFR: ${result.jsn.toFixed(1)} (JSN), ${result.ckdEpi.toFixed(1)} (CKD-EPI 2021).`
                  )
                }
              >
                <Copy size={14} />
              </button>
            </div>
          ) : (
            <div className="text-sm text-gray-500">Cr と 年齢 を入力してください。</div>
          )}
        </div>
      </div>
    </AppDialog>
  );
}
