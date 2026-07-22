import { useEffect } from "react";
import { useEditDrugStore, startUsageSupplEditing, clearFocus } from "./edit-drug-store";

export default function UsageSupplField() {
  const value = useEditDrugStore((s) => s.group.用法補足レコード);
  const focus = useEditDrugStore((s) => s.focus);

  useEffect(() => {
    if (focus === "usageSuppl") {
      startUsageSupplEditing(0);
      clearFocus();
    }
  }, [focus]);

  if (!value || value.length === 0) {
    return null;
  }

  return (
    <div>
      {value.map((record, index) => (
        <div key={index} className="cursor-pointer" onClick={() => startUsageSupplEditing(index)}>
          {record.用法補足情報 || "（空白）"}
        </div>
      ))}
    </div>
  );
}
