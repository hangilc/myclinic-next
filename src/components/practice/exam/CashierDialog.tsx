"use client";

import { useEffect, useRef, useState } from "react";
import { calcRezeptMeisai, MeisaiWrapper, type Meisai } from "@/lib/rezept-meisai";
import { getVisit } from "@/lib/api";
import AppCheckbox from "@/components/ui-app/AppCheckbox";
import AppDialog from "@/components/ui-app/AppDialog";
import AppButton from "@/components/ui-app/AppButton";
import AppInput from "@/components/ui-app/AppInput";
import AppLink from "@/components/ui-app/AppLink";

function readHokengai(attr: Record<string, unknown> | undefined): string[] {
  if (!attr) return [];
  const hokengai = attr.hokengai;
  if (!Array.isArray(hokengai)) return [];
  return hokengai.filter((v): v is string => typeof v === "string" && v !== "");
}

interface CashierDialogProps {
  isOpen: boolean;
  visitId: number;
  onClose: () => void;
  onEndPatient: (charge: number, mishuu: boolean) => Promise<void>;
}

export default function CashierDialog({
  isOpen,
  visitId,
  onClose,
  onEndPatient,
}: CashierDialogProps) {
  const [meisai, setMeisai] = useState<Meisai | null>(null);
  const [chargeValue, setChargeValue] = useState("");
  const [editMode, setEditMode] = useState(false);
  const [editValue, setEditValue] = useState("");
  const [isMishuu, setIsMishuu] = useState(false);
  const [hokengai, setHokengai] = useState<string[]>([]);
  const [submitting, setSubmitting] = useState(false);
  const editInputRef = useRef<HTMLInputElement>(null);
  // Synchronous guard against a double-fire (double-click / stray Enter) before
  // React can re-render and disable the button — end-patient must run at most once.
  const submittingRef = useRef(false);
  useEffect(() => {
    if (!isOpen) return;
    setMeisai(null);
    setEditMode(false);
    setIsMishuu(false);
    setHokengai([]);
    void calcRezeptMeisai(visitId).then((m) => {
      setMeisai(m);
      setChargeValue(m.charge.toString());
    });
    void getVisit(visitId).then((v) => {
      setHokengai(readHokengai(v.attributes as Record<string, unknown> | undefined));
    });
  }, [isOpen, visitId]);

  useEffect(() => {
    if (editMode && editInputRef.current) {
      editInputRef.current.focus();
      editInputRef.current.select();
    }
  }, [editMode]);

  const wrapper = meisai ? new MeisaiWrapper(meisai) : null;
  const grouped = wrapper?.getGrouped();

  function handleModify() {
    setEditValue(chargeValue);
    setEditMode(true);
  }

  function handleEditEnter() {
    const n = parseInt(editValue);
    if (isNaN(n) || n < 0) {
      alert("入力がゼロ以上の整数でありません。");
      return;
    }
    setChargeValue(n.toString());
    setEditMode(false);
  }

  function handleEditDefault() {
    if (meisai) {
      setEditValue(meisai.charge.toString());
    }
  }

  async function handleEnter() {
    if (submittingRef.current) return;
    const charge = parseInt(chargeValue);
    if (isNaN(charge)) {
      alert("請求金額が数字でありません。");
      return;
    }
    submittingRef.current = true;
    setSubmitting(true);
    try {
      await onEndPatient(charge, isMishuu);
      onClose();
    } finally {
      submittingRef.current = false;
      setSubmitting(false);
    }
  }

  return (
    <AppDialog
      open={isOpen}
      onClose={onClose}
      title="会計"
      className="max-w-sm"
      footer={
        <>
          <AppCheckbox
            checked={isMishuu}
            onCheckedChange={(e) => setIsMishuu(!!e.checked)}
            className="mr-2"
          >
            未収扱
          </AppCheckbox>
          <AppButton
            size="sm"
            onClick={() => void handleEnter()}
            disabled={editMode || meisai == null || submitting}
            loading={submitting}
          >
            入力
          </AppButton>
          <AppButton
            size="sm"
            variant="outline"
            onClick={onClose}
            disabled={editMode || submitting}
          >
            キャンセル
          </AppButton>
        </>
      }
    >
      {wrapper == null ? (
        <div>計算中...</div>
      ) : (
        <div className="flex flex-col gap-2">
          {grouped && (
            <div>
              {Array.from(grouped.values()).map((data) => (
                <div key={data.sectionName} className="text-sm">
                  {data.sectionName}：{data.sectionTotalTen}点
                </div>
              ))}
            </div>
          )}
          <div className="text-sm">
            総点：{wrapper.totalTen()}点、負担割：{wrapper.futanWari}割
          </div>
          {hokengai.length > 0 && (
            <div>
              <div className="text-sm font-bold">自費保険外項目</div>
              {hokengai.map((item, i) => (
                <div key={`${i}-${item}`} className="text-sm">・{item}</div>
              ))}
            </div>
          )}
          {editMode ? (
            <div className="border border-gray-300 rounded-md p-2">
              <div className="flex items-center gap-1">
                <div className="text-sm">請求金額：</div>
                <AppInput
                  ref={editInputRef}
                  size="sm"
                  className="w-[5em]"
                  value={editValue}
                  onChange={(e) => setEditValue(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") handleEditEnter();
                  }}
                />
                <div className="text-sm">円</div>
              </div>
              <div className="flex items-center justify-end gap-2 mt-2">
                <AppLink className="text-sm" onClick={handleEditDefault}>既定値</AppLink>
                <AppButton size="xs" onClick={handleEditEnter}>入力</AppButton>
                <AppButton size="xs" variant="outline" onClick={() => setEditMode(false)}>キャンセル</AppButton>
              </div>
            </div>
          ) : (
            <div className="flex items-center gap-2">
              <div className="text-sm">請求額：{chargeValue}円</div>
              <AppLink className="text-sm" onClick={handleModify}>変更</AppLink>
            </div>
          )}
        </div>
      )}
    </AppDialog>
  );
}
