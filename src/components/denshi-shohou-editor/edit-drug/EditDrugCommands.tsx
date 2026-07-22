import React, { useState } from "react";
import {
  useEditDrugStore,
  addDrugSuppl,
  addDrugSupplWithValue,
  addUneven,
  addUsageSuppl,
  deleteDrug,
  validate,
  saveDrugNameConv,
  setUnit,
} from "./edit-drug-store";
import { cn } from "@/lib/utils";
import AppButton from "@/components/ui-app/AppButton";
import AppLink from "@/components/ui-app/AppLink";

export default function EditDrugCommands({
  onEnter,
  onCancel,
  extraCommands,
}: {
  onEnter: () => void;
  onCancel: () => void;
  extraCommands?: React.ReactNode;
}) {
  const drug = useEditDrugStore((s) => s.drug);
  const group = useEditDrugStore((s) => s.group);
  const originalDrugName = useEditDrugStore((s) => s.originalDrugName);
  const originalDrugCode = useEditDrugStore((s) => s.originalDrugCode);
  const drugNameConvMap = useEditDrugStore((s) => s.drugNameConvMap);
  const currentDrugName = drug.薬品レコード.薬品名称;
  const convCandidate = (
    originalDrugName !== "" &&
    originalDrugCode === "" &&
    currentDrugName !== "" &&
    originalDrugName !== currentDrugName &&
    !(originalDrugName in drugNameConvMap)
  ) ? { src: originalDrugName, dst: currentDrugName } : null;
  const [addConv, setAddConv] = useState(true);

  async function handleUnitEdit() {
    const unit = prompt("単位名入力");
    if( unit === null ){
      return;
    }
    setUnit(unit);
    await validate();
  }

  const henkoFukaDisabled = !!drug.薬品補足レコード?.some(
    (s) =>
      s.薬品補足情報 === "先発医薬品患者希望" ||
      s.薬品補足情報 === "後発品変更不可",
  );
  const kanjaKibouDisabled = !!drug.薬品補足レコード?.some(
    (s) =>
      s.薬品補足情報 === "後発品変更不可" ||
      s.薬品補足情報 === "先発医薬品患者希望",
  );
  const fukinDisabled = drug.不均等レコード != undefined;
  const ippoukaDisabled = !!group.用法補足レコード?.some(
    (s) => s.用法補足情報 === "一包化",
  );

  return (
    <div className="text-right mt-2.5 border-t-2 border-[#ccc] pt-2.5">
      {/* Sub-commands */}
      <div className="text-left mb-1.5">
        <div className="flex flex-wrap gap-x-2 gap-y-0">
          <AppLink
            className={cn("text-[14px]", henkoFukaDisabled && "pointer-events-none text-gray-400")}
            onClick={() => {
              addDrugSupplWithValue("後発品変更不可");
              validate();
            }}
          >
            変更不可
          </AppLink>
          <AppLink
            className={cn("text-[14px]", kanjaKibouDisabled && "pointer-events-none text-gray-400")}
            onClick={() => {
              addDrugSupplWithValue("先発医薬品患者希望");
              validate();
            }}
          >
            患者希望
          </AppLink>
          <AppLink className="text-[14px]" onClick={addDrugSuppl}>
            薬品補足
          </AppLink>

          <AppLink
            className={cn("text-[14px]", fukinDisabled && "pointer-events-none text-gray-400")}
            onClick={addUneven}
          >
            不均等
          </AppLink>

          <AppLink
            className={cn("text-[14px]", ippoukaDisabled && "pointer-events-none text-gray-400")}
            onClick={() => addUsageSuppl("一包化")}
          >
            一包化
          </AppLink>
          <AppLink className="text-[14px]" onClick={() => addUsageSuppl("", true)}>
            用法補足
          </AppLink>
          <AppLink className="text-[14px]" onClick={handleUnitEdit}>
            単位入力
          </AppLink>
        </div>
      </div>
      {convCandidate && (
        <div className="mb-1.5 text-sm">
          <label style={{ cursor: "pointer" }}>
            <input
              type="checkbox"
              checked={addConv}
              onChange={(e) => setAddConv(e.target.checked)}
            />{" "}
            名前変換に追加: {convCandidate.src} → {convCandidate.dst}
          </label>
        </div>
      )}
      <div className="flex items-center justify-end gap-2">
        {extraCommands}
        <AppLink onClick={deleteDrug}>薬品削除</AppLink>
        <AppButton size="xs" variant="primary" onClick={async () => {
          if (convCandidate && addConv) {
            await saveDrugNameConv(convCandidate.src, convCandidate.dst);
          }
          onEnter();
        }}>
          入力
        </AppButton>
        <AppButton size="xs" onClick={onCancel}>
          キャンセル
        </AppButton>
      </div>
    </div>
  );
}
