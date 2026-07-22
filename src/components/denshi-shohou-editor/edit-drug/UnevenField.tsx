import { useEffect } from "react";
import { serializeUneven } from "@/lib/denshi-helper";
import { useEditDrugStore, startUnevenEditing, clearFocus } from "./edit-drug-store";

export default function UnevenField() {
  const value = useEditDrugStore((s) => s.drug.不均等レコード);
  const focus = useEditDrugStore((s) => s.focus);

  useEffect(() => {
    if (focus === "uneven") {
      startUnevenEditing();
      clearFocus();
    }
  }, [focus]);

  if (value === undefined) {
    return null;
  }

  return (
    <div className="cursor-pointer" onClick={startUnevenEditing}>
      {serializeUneven(value) || "（なし）"}
    </div>
  );
}
