import { useEffect, useRef } from "react";
import { CircleCheck, CircleX } from "lucide-react";
import { toHankaku } from "@/lib/zenkaku";
import {
  useEditDrugStore,
  clearFocus,
  setTimesEditText,
  setTimes,
  endTimesEditing,
  validate,
} from "./edit-drug-store";
import AppInput from "@/components/ui-app/AppInput";
import AppLink from "@/components/ui-app/AppLink";

export default function TimesEdit() {
  const zaikeiKubun = useEditDrugStore((s) => s.group.剤形レコード.剤形区分);
  const inputText = useEditDrugStore((s) => s.times.editInputText);
  const focus = useEditDrugStore((s) => s.focus);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (focus === "times") {
      inputRef.current?.focus();
      clearFocus();
    }
  }, [focus]);

  const unitText = zaikeiKubun === "内服" ? "日分" : "回分";

  async function handleSubmit() {
    const n = parseInt(toHankaku(inputText.trim()));
    if (isNaN(n)) {
      alert("日数・回数が整数でありません。");
      return;
    }
    if (n <= 0) {
      alert("日数・回数が正の整数でありません。");
      return;
    }
    setTimes(n);
    endTimesEditing();
    await validate();
  }

  function handleCancel() {
    endTimesEditing();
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
        onChange={(e) => setTimesEditText(e.target.value)}
        onFocus={(e) => e.target.select()}
        size="sm"
        className="w-[6em]"
      />
      {unitText}
      <AppLink onClick={handleSubmit}><CircleCheck size={20} /></AppLink>
      <AppLink onClick={handleCancel}><CircleX size={20} /></AppLink>
    </form>
  );
}
