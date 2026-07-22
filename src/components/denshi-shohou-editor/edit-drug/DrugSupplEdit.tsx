import { useEffect, useRef } from "react";
import { CircleCheck, CircleX, Trash2 } from "lucide-react";
import {
  useEditDrugStore,
  clearFocus,
  setDrugSupplEditIndex,
  setDrugSupplEditText,
  setDrugSuppl,
  endDrugSupplEditing,
} from "./edit-drug-store";
import AppInput from "@/components/ui-app/AppInput";
import AppLink from "@/components/ui-app/AppLink";

export default function DrugSupplEdit() {
  const value = useEditDrugStore((s) => s.drug.薬品補足レコード);
  const editingIndex = useEditDrugStore((s) => s.drugSuppl.editIndex);
  const inputText = useEditDrugStore((s) => s.drugSuppl.editInputText);
  const focus = useEditDrugStore((s) => s.focus);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (focus === "drugSuppl") {
      inputRef.current?.focus();
      clearFocus();
    }
  }, [focus]);

  if (!value || value.length === 0) {
    return null;
  }

  function handleItemClick(index: number) {
    setDrugSupplEditIndex(index);
  }

  function handleSubmit() {
    if (editingIndex < 0 || !value) return;
    if (inputText === "") return;
    const updated = value.map((r, i) =>
      i === editingIndex ? { ...r, 薬品補足情報: inputText } : r
    );
    setDrugSuppl(updated);
    endDrugSupplEditing();
  }

  function handleCancel() {
    endDrugSupplEditing();
  }

  function handleDelete() {
    if (editingIndex < 0 || !value) return;
    const updated = value.filter((_, i) => i !== editingIndex);
    setDrugSuppl(updated.length > 0 ? updated : undefined);
    endDrugSupplEditing();
  }

  return (
    <div>
      {value.map((record, index) =>
        editingIndex !== index ? (
          <div key={index} className="cursor-pointer" onClick={() => handleItemClick(index)}>
            {record.薬品補足情報 || "（空白）"}
          </div>
        ) : (
          <form
            key={index}
            className="flex items-center gap-0.5"
            onSubmit={(e) => { e.preventDefault(); handleSubmit(); }}
          >
            <AppInput
              type="text"
              ref={inputRef}
              value={inputText}
              onChange={(e) => setDrugSupplEditText(e.target.value)}
              size="sm"
            />
            <AppLink onClick={handleSubmit}><CircleCheck size={20} /></AppLink>
            <AppLink onClick={handleCancel}><CircleX size={20} /></AppLink>
            <AppLink onClick={handleDelete}><Trash2 size={20} /></AppLink>
          </form>
        )
      )}
    </div>
  );
}
