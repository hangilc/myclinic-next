import { useEffect } from "react";
import {
  useEditDrugStore,
  startDrugNameEditing,
  convertToIppanmei,
  clearFocus,
  validate,
} from "./edit-drug-store";
import AppLink from "@/components/ui-app/AppLink";

export default function DrugNameField() {
  const drug = useEditDrugStore((s) => s.drug);
  const ippanmeicode = useEditDrugStore((s) => s.drugName.ippanmeicode);
  const focus = useEditDrugStore((s) => s.focus);

  useEffect(() => {
    if (focus === "drugName") {
      startDrugNameEditing();
      clearFocus();
    }
  }, [focus]);
  const isConvertibleToIppanmei =
    !!ippanmeicode && drug.薬品レコード.薬品コード !== ippanmeicode;

  return (
    <div className="flex items-center gap-1">
      <div className="cursor-pointer" onClick={() => startDrugNameEditing()}>
        {drug.薬品レコード.薬品名称 || "（未設定）"}
        {drug.薬品レコード.薬品コード === "" && "（コードなし）"}
        {isConvertibleToIppanmei && (
          <AppLink
            onClick={(e) => {
              e.stopPropagation();
              convertToIppanmei();
            }}
            className="text-[12px] ml-1.5"
          >
            一般名に
          </AppLink>
        )}
      </div>
    </div>
  );
}
