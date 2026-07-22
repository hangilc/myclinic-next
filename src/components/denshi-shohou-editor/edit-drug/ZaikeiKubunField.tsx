import { useEffect } from "react";
import { checkForZaikeiInconsistency } from "@/lib/denshi-shohou/validate-denshi-shohou";
import {
  useEditDrugStore,
  startZaikeiKubunEditing,
  clearFocus,
} from "./edit-drug-store";

export default function ZaikeiKubunField() {
  const value = useEditDrugStore((s) => s.group.剤形レコード.剤形区分);
  const johoKubun = useEditDrugStore((s) => s.drug.薬品レコード.情報区分);
  const focus = useEditDrugStore((s) => s.focus);

  useEffect(() => {
    if (focus === "zaikeiKubun") {
      startZaikeiKubunEditing();
      clearFocus();
    }
  }, [focus]);

  return (
    <>
      <div className="cursor-pointer" onClick={startZaikeiKubunEditing}>
        {value}
      </div>
    </>
  );
}
