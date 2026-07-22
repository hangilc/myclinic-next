import { useEffect, useRef } from "react";
import { CircleCheck, CircleX, Trash2 } from "lucide-react";
import { deserializeUneven } from "@/lib/denshi-helper";
import {
  useEditDrugStore,
  clearFocus,
  setUnevenEditText,
  setUneven,
  endUnevenEditing,
} from "./edit-drug-store";
import AppInput from "@/components/ui-app/AppInput";
import AppLink from "@/components/ui-app/AppLink";

export default function UnevenEdit() {
  const inputText = useEditDrugStore((s) => s.uneven.editInputText);
  const focus = useEditDrugStore((s) => s.focus);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (focus === "uneven") {
      inputRef.current?.focus();
      clearFocus();
    }
  }, [focus]);

  function handleSubmit() {
    try {
      const uneven = deserializeUneven(inputText);
      setUneven(uneven);
      endUnevenEditing();
    } catch (e) {
      alert(e);
    }
  }

  function handleCancel() {
    endUnevenEditing();
  }

  function handleDelete() {
    setUneven(undefined);
    endUnevenEditing();
  }

  return (
    <form
      className="flex items-center gap-0.5"
      onSubmit={(e) => { e.preventDefault(); handleSubmit(); }}
    >
      <AppInput
        type="text"
        ref={inputRef}
        value={inputText}
        onChange={(e) => setUnevenEditText(e.target.value)}
        size="sm"
      />
      <AppLink onClick={handleSubmit}><CircleCheck size={20} /></AppLink>
      <AppLink onClick={handleCancel}><CircleX size={20} /></AppLink>
      <AppLink onClick={handleDelete}><Trash2 size={20} /></AppLink>
    </form>
  );
}
