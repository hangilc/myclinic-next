import { useEffect } from "react";
import { useEditDrugStore, startDrugSupplEditing, clearFocus } from "./edit-drug-store";

export default function DrugSupplField() {
  const value = useEditDrugStore((s) => s.drug.薬品補足レコード);
  const focus = useEditDrugStore((s) => s.focus);

  useEffect(() => {
    if (focus === "drugSuppl") {
      startDrugSupplEditing(0);
      clearFocus();
    }
  }, [focus]);

  if (!value || value.length === 0) {
    return null;
  }

  return (
    <div>
      {value.map((record, index) => (
        <div key={index} className="cursor-pointer" onClick={() => startDrugSupplEditing(index)}>
          {record.薬品補足情報 || "（空白）"}
        </div>
      ))}
    </div>
  );
}
