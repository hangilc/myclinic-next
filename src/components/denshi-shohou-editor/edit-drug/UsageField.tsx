import { useEffect } from "react";
import { useEditDrugStore, startUsageEditing, clearFocus } from "./edit-drug-store";

const freeTextCode = "0X0XXXXXXXXX0000";

export default function UsageField() {
  const value = useEditDrugStore((s) => s.group.用法レコード);
  const focus = useEditDrugStore((s) => s.focus);

  useEffect(() => {
    if (focus === "usage") {
      startUsageEditing();
      clearFocus();
    }
  }, [focus]);

  function rep(): string {
    const s = value.用法名称;
    return s === "" ? "（未設定）" : s;
  }

  function codeModeLabel(): string {
    if (value.用法コード === freeTextCode) return "（自由文章）";
    if (value.用法コード === "") return "（コードなし）";
    return "";
  }

  return (
    <div className="cursor-pointer" onClick={() => startUsageEditing()}>
      {rep()} {codeModeLabel()}
    </div>
  );
}
