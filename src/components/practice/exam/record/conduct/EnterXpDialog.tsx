"use client";

import { useEffect, useState } from "react";
import { CONDUCT_KIND_GAZOU } from "@/lib/models/conduct-kind";
import type { VisitEx } from "@/lib/models/visit-ex";
import type { ConductSpec } from "@/components/practice/exam/record/shinryou/regular-names";
import { enterRegularShinryou } from "@/components/practice/exam/record/shinryou/helper";
import AppDialog from "@/components/ui-app/AppDialog";
import AppButton from "@/components/ui-app/AppButton";

const initLabel = "胸部単純Ｘ線";
const initFilm = "大角";

const selectCls = "h-8 border border-gray-500 rounded-md px-2 text-sm bg-white";

interface EnterXpDialogProps {
  isOpen: boolean;
  onClose: () => void;
  visit: VisitEx;
  onEnter?: () => Promise<void> | void;
}

export default function EnterXpDialog({ isOpen, onClose, visit, onEnter }: EnterXpDialogProps) {
  const [label, setLabel] = useState(initLabel);
  const [film, setFilm] = useState(initFilm);
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    if (isOpen) {
      setLabel(initLabel);
      setFilm(initFilm);
      setIsSubmitting(false);
    }
  }, [isOpen]);

  async function doEnter() {
    setIsSubmitting(true);
    try {
      const c: ConductSpec = {
        kind: CONDUCT_KIND_GAZOU,
        labelOption: label,
        shinryou: ["単純撮影（アナログ撮影）", "単純撮影（イ）の写真診断"],
        drug: [],
        kizai: [{ name: film, amount: 1 }],
      };
      await enterRegularShinryou(visit, [], [c]);
      await onEnter?.();
      onClose();
    } catch (ex) {
      const message = ex instanceof Error ? ex.message : String(ex);
      window.alert(message);
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <AppDialog
      open={isOpen}
      onClose={onClose}
      title="Ｘ線検査入力"
      className="max-w-80"
      footer={
        <>
          <AppButton size="sm" variant="primary" onClick={() => void doEnter()} disabled={isSubmitting} loading={isSubmitting}>
            入力
          </AppButton>
          <AppButton size="sm" variant="outline" onClick={onClose} disabled={isSubmitting}>
            キャンセル
          </AppButton>
        </>
      }
    >
      <div className="flex flex-col gap-3">
        <select className={selectCls} value={label} onChange={(e) => setLabel(e.target.value)}>
          <option>胸部単純Ｘ線</option>
          <option>腹部単純Ｘ線</option>
        </select>
        <select className={selectCls} value={film} onChange={(e) => setFilm(e.target.value)}>
          <option>大角</option>
          <option>四ツ切</option>
        </select>
      </div>
    </AppDialog>
  );
}
