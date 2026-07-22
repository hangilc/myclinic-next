import { useEffect } from "react";
import {
  useEditDrugStore,
  startJohoKubunEditing,
  clearFocus,
} from "./edit-drug-store";

export default function JohoKubunField() {
  const value = useEditDrugStore((s) => s.drug.薬品レコード.情報区分);
  const zaikeiKubun = useEditDrugStore((s) => s.group.剤形レコード.剤形区分);
  const focus = useEditDrugStore((s) => s.focus);

  useEffect(() => {
    if (focus === "johoKubun") {
      startJohoKubunEditing();
      clearFocus();
    }
  }, [focus]);

  return (
    <>
      <div className="cursor-pointer" onClick={startJohoKubunEditing}>
        {value}
      </div>
    </>
  );
}
