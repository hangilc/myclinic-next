"use client";

import { useState } from "react";
import { Trash2, CircleCheck, CircleX, Eraser } from "lucide-react";
import type { 検査値データ等レコード } from "@/lib/denshi-shohou/presc-info";
import AppButton from "@/components/ui-app/AppButton";
import AppInput from "@/components/ui-app/AppInput";
import AppLink from "@/components/ui-app/AppLink";

interface EditExamInfoPaneProps {
  initialInfo: 検査値データ等レコード[] | undefined;
  addNew?: boolean;
  onUpdate: (value: 検査値データ等レコード[] | undefined) => void;
  onClose: () => void;
}

export default function EditExamInfoPane({
  initialInfo,
  addNew,
  onUpdate,
  onClose,
}: EditExamInfoPaneProps) {
  const [records, setRecords] = useState<検査値データ等レコード[]>(() => {
    const base = (initialInfo ?? []).map((r) => ({ ...r }));
    if (addNew) base.push({ 検査値データ等: "" });
    return base;
  });
  const [editingIndex, setEditingIndex] = useState<number | null>(() => {
    if (addNew) return (initialInfo ?? []).length;
    const last = (initialInfo ?? []).length - 1;
    if (last >= 0 && initialInfo![last].検査値データ等 === "") return last;
    return null;
  });
  const [inputText, setInputText] = useState("");

  function sync(newRecords: 検査値データ等レコード[]) {
    setRecords(newRecords);
    onUpdate(newRecords.length > 0 ? newRecords : undefined);
  }

  function startEdit(index: number) {
    setEditingIndex(index);
    setInputText(records[index].検査値データ等);
  }

  function handleEnter(index: number) {
    const t = inputText.trim();
    if (t === "") {
      alert("検査結果情報の内容が空白です。");
      return;
    }
    const newRecords = records.map((r, i) =>
      i === index ? { ...r, 検査値データ等: t } : r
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
    if (editingIndex !== null && records[editingIndex].検査値データ等 === "") {
      const newRecords = records.filter((_, i) => i !== editingIndex);
      setEditingIndex(null);
      sync(newRecords);
    } else {
      setEditingIndex(null);
    }
  }

  function handleAdd() {
    const newRecords = [...records, { 検査値データ等: "" }];
    setRecords(newRecords);
    setEditingIndex(newRecords.length - 1);
    setInputText("");
  }

  return (
    <div>
      <div className="font-bold mb-1.5">
        検査結果情報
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
                {record.検査値データ等 || "（空白）"}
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
