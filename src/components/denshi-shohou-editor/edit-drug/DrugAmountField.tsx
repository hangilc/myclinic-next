import { useEffect } from "react";
import { useEditDrugStore, startDrugAmountEditing, clearFocus } from "./edit-drug-store";

export default function DrugAmountField() {
  const amount = useEditDrugStore((s) => s.drug.薬品レコード.分量);
  const unitName = useEditDrugStore((s) => s.drug.薬品レコード.単位名);
  const focus = useEditDrugStore((s) => s.focus);

  useEffect(() => {
    if (focus === "drugAmount") {
      startDrugAmountEditing();
      clearFocus();
    }
  }, [focus]);

  return (
    <div className="cursor-pointer" onClick={() => startDrugAmountEditing()}>
      {amount || "（未設定）"}{unitName}
    </div>
  );
}
