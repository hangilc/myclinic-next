"use client";

import { useState } from "react";
import { Trash2, CircleCheck, CircleX, Eraser } from "lucide-react";
import type { 備考レコード } from "@/lib/denshi-shohou/presc-info";
import AppButton from "@/components/ui-app/AppButton";
import AppInput from "@/components/ui-app/AppInput";
import AppLink from "@/components/ui-app/AppLink";

interface EditBikouPaneProps {
  initialBikou: 備考レコード[] | undefined;
  addNew?: boolean;
  focusIndex?: number;
  onUpdate: (value: 備考レコード[] | undefined) => void;
  onClose: () => void;
}

export default function EditBikouPane({
  initialBikou,
  addNew,
  focusIndex,
  onUpdate,
  onClose,
}: EditBikouPaneProps) {
  const [records, setRecords] = useState<備考レコード[]>(() => {
    const base = (initialBikou ?? []).map((r) => ({ ...r }));
    if (addNew) base.push({ 備考: "" });
    return base;
  });
  const [editingIndex, setEditingIndex] = useState<number | null>(() => {
    if (addNew) {
      return (initialBikou ?? []).length;
    }
    if (
      focusIndex !== undefined &&
      focusIndex >= 0 &&
      focusIndex < (initialBikou ?? []).length
    ) {
      return focusIndex;
    }
    const last = (initialBikou ?? []).length - 1;
    if (last >= 0 && (initialBikou![last].備考 === "")) return last;
    return null;
  });
  const [inputText, setInputText] = useState(() => {
    if (
      !addNew &&
      focusIndex !== undefined &&
      focusIndex >= 0 &&
      focusIndex < (initialBikou ?? []).length
    ) {
      return initialBikou![focusIndex].備考;
    }
    return "";
  });

  function sync(newRecords: 備考レコード[]) {
    setRecords(newRecords);
    onUpdate(newRecords.length > 0 ? newRecords : undefined);
  }

  function startEdit(index: number) {
    setEditingIndex(index);
    setInputText(records[index].備考);
  }

  function handleEnter(index: number) {
    const t = inputText.trim();
    if (t === "") {
      alert("備考の内容が空白です。");
      return;
    }
    const newRecords = records.map((r, i) =>
      i === index ? { ...r, 備考: t } : r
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
    if (editingIndex !== null && records[editingIndex].備考 === "") {
      const newRecords = records.filter((_, i) => i !== editingIndex);
      setEditingIndex(null);
      sync(newRecords);
    } else {
      setEditingIndex(null);
    }
  }

  function handleAdd() {
    const newRecords = [...records, { 備考: "" }];
    setRecords(newRecords);
    setEditingIndex(newRecords.length - 1);
    setInputText("");
  }

  return (
    <div>
      <div className="font-bold mb-1.5">
        備考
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
              <div
                className="cursor-pointer flex-1"
                onClick={() => startEdit(i)}
              >
                {record.備考 || "（空白）"}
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
