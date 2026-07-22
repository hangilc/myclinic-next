"use client";

import { useState } from "react";
import { Trash2, CircleCheck, CircleX, Eraser } from "lucide-react";
import type { 提供診療情報レコード } from "@/lib/denshi-shohou/presc-info";
import AppButton from "@/components/ui-app/AppButton";
import AppInput from "@/components/ui-app/AppInput";
import AppLink from "@/components/ui-app/AppLink";

interface EditClinicalInfoPaneProps {
  initialInfo: 提供診療情報レコード[] | undefined;
  addNew?: boolean;
  focusIndex?: number;
  onUpdate: (value: 提供診療情報レコード[] | undefined) => void;
  onClose: () => void;
}

export default function EditClinicalInfoPane({
  initialInfo,
  addNew,
  focusIndex,
  onUpdate,
  onClose,
}: EditClinicalInfoPaneProps) {
  const [records, setRecords] = useState<提供診療情報レコード[]>(() => {
    const base = (initialInfo ?? []).map((r) => ({ ...r }));
    if (addNew) base.push({ コメント: "" });
    return base;
  });
  const [editingIndex, setEditingIndex] = useState<number | null>(() => {
    if (addNew) return (initialInfo ?? []).length;
    if (
      focusIndex !== undefined &&
      focusIndex >= 0 &&
      focusIndex < (initialInfo ?? []).length
    ) {
      return focusIndex;
    }
    const last = (initialInfo ?? []).length - 1;
    if (last >= 0 && initialInfo![last].コメント === "") return last;
    return null;
  });
  const [inputText, setInputText] = useState(() => {
    if (
      !addNew &&
      focusIndex !== undefined &&
      focusIndex >= 0 &&
      focusIndex < (initialInfo ?? []).length
    ) {
      return initialInfo![focusIndex].コメント;
    }
    return "";
  });

  function sync(newRecords: 提供診療情報レコード[]) {
    setRecords(newRecords);
    onUpdate(newRecords.length > 0 ? newRecords : undefined);
  }

  function startEdit(index: number) {
    setEditingIndex(index);
    setInputText(records[index].コメント);
  }

  function handleEnter(index: number) {
    const t = inputText.trim();
    if (t === "") {
      alert("提供診療情報の内容が空白です。");
      return;
    }
    const newRecords = records.map((r, i) =>
      i === index ? { ...r, コメント: t } : r
    );
    setEditingIndex(null);
    sync(newRecords);
  }

  function handleDelete(index: number) {
    const newRecords = records.filter((_, i) => i !== index);
    if (editingIndex === index) setEditingIndex(null);
    sync(newRecords);
  }

  function handleCancel() {
    if (editingIndex !== null && records[editingIndex].コメント === "") {
      const newRecords = records.filter((_, i) => i !== editingIndex);
      setEditingIndex(null);
      sync(newRecords);
    } else {
      setEditingIndex(null);
    }
  }

  function handleAdd() {
    const newRecords = [...records, { コメント: "" }];
    setRecords(newRecords);
    setEditingIndex(newRecords.length - 1);
    setInputText("");
  }

  return (
    <div>
      <div className="font-bold mb-1.5">
        提供診療情報
      </div>
      {records.map((record, i) => (
        <div key={i} className="my-1.5">
          {editingIndex === i ? (
            <form
              className="flex items-center gap-1"
              onSubmit={(e) => { e.preventDefault(); handleEnter(i); }}
            >
              <AppInput
                size="sm"
                className="flex-1"
                value={inputText}
                onChange={(e) => setInputText(e.target.value)}
                autoFocus
              />
              <AppLink onClick={() => handleEnter(i)}><CircleCheck size={20} /></AppLink>
              <AppLink onClick={() => setInputText("")}><Eraser size={20} /></AppLink>
              <AppLink onClick={handleCancel}><CircleX size={20} /></AppLink>
              <AppLink onClick={() => handleDelete(i)}><Trash2 size={20} /></AppLink>
            </form>
          ) : (
            <div className="flex items-center gap-1">
              <div className="cursor-pointer flex-1" onClick={() => startEdit(i)}>
                {record.コメント || "（空白）"}
              </div>
              <AppLink onClick={() => handleDelete(i)}><Trash2 size={20} /></AppLink>
            </div>
          )}
        </div>
      ))}
      <div className="mt-2.5 flex items-center gap-1.5">
        <AppLink onClick={handleAdd}>
          追加
        </AppLink>
        <AppButton size="sm" variant="outline" onClick={onClose}>
          閉じる
        </AppButton>
      </div>
    </div>
  );
}
