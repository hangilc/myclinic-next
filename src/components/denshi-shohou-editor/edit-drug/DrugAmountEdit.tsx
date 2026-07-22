import { useEffect, useRef } from "react";
import { CircleCheck, CircleX } from "lucide-react";
import { toHankaku } from "@/lib/zenkaku";
import {
  useEditDrugStore,
  clearFocus,
  setDrugAmountEditText,
  setAmount,
  endDrugAmountEditing,
  validate,
} from "./edit-drug-store";
import AppInput from "@/components/ui-app/AppInput";
import AppLink from "@/components/ui-app/AppLink";

export default function DrugAmountEdit() {
  const inputText = useEditDrugStore((s) => s.drugAmount.editInputText);
  const unitName = useEditDrugStore((s) => s.drug.薬品レコード.単位名);
  const focus = useEditDrugStore((s) => s.focus);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (focus === "drugAmount") {
      inputRef.current?.focus();
      clearFocus();
    }
  }, [focus]);

  async function handleSubmit() {
    const n = parseFloat(toHankaku(inputText.trim()));
    if (isNaN(n)) {
      console.error("薬品分量が数値でありません。", { inputText });
      alert("薬品分量が数値でありません。");
      return;
    }
    if (n <= 0) {
      console.error("薬品分量が正の数値でありません。", { inputText, parsed: n });
      alert("薬品分量が正の数値でありません。");
      return;
    }
    setAmount(n.toString());
    endDrugAmountEditing();
    await validate();
  }

  function handleCancel() {
    endDrugAmountEditing();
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
        onChange={(e) => setDrugAmountEditText(e.target.value)}
        onFocus={(e) => e.target.select()}
        size="sm"
        className="w-[6em] mr-1"
      />{unitName}
      <AppLink onClick={handleSubmit}><CircleCheck size={20} /></AppLink>
      <AppLink onClick={handleCancel}><CircleX size={20} /></AppLink>
    </form>
  );
}
