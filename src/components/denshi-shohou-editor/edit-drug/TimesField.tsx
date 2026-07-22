import { useEffect } from "react";
import { toZenkaku } from "@/lib/zenkaku";
import { useEditDrugStore, startTimesEditing, clearFocus } from "./edit-drug-store";

export default function TimesField() {
  const zaikeiKubun = useEditDrugStore((s) => s.group.剤形レコード.剤形区分);
  const value = useEditDrugStore((s) => s.group.剤形レコード.調剤数量);
  const focus = useEditDrugStore((s) => s.focus);

  useEffect(() => {
    if (focus === "times") {
      startTimesEditing();
      clearFocus();
    }
  }, [focus]);

  const unitText = zaikeiKubun === "内服" ? "日分" : "回分";

  return (
    <div className="cursor-pointer" onClick={() => startTimesEditing()}>
      {toZenkaku(value.toString())}{unitText}
    </div>
  );
}
