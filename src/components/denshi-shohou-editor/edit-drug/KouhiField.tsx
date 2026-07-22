import { useEffect } from "react";
import type { KouhiSet } from "@/lib/denshi-shohou/kouhi-set";
import { kouhiRep } from "@/lib/wrappers/kouhi-wrapper";
import { useEditDrugStore, startKouhiEditing, clearFocus } from "./edit-drug-store";

function futanRep(futan: boolean | undefined): string {
  if (futan === undefined) return "規定";
  return futan ? "適用" : "不適用";
}

interface KouhiFieldProps {
  kouhiSet: KouhiSet;
}

export default function KouhiField({ kouhiSet }: KouhiFieldProps) {
  const value = useEditDrugStore((s) => s.drug.負担区分レコード);
  const focus = useEditDrugStore((s) => s.focus);

  useEffect(() => {
    if (focus === "kouhi") {
      startKouhiEditing();
      clearFocus();
    }
  }, [focus]);

  return (
    <div className="cursor-pointer" onClick={startKouhiEditing}>
      {kouhiSet.kouhi1 && (
        <span>{kouhiRep(kouhiSet.kouhi1.公費負担者番号)}：{futanRep(value?.第一公費負担区分)} </span>
      )}
      {kouhiSet.kouhi2 && (
        <span>{kouhiRep(kouhiSet.kouhi2.公費負担者番号)}：{futanRep(value?.第二公費負担区分)} </span>
      )}
      {kouhiSet.kouhi3 && (
        <span>{kouhiRep(kouhiSet.kouhi3.公費負担者番号)}：{futanRep(value?.第三公費負担区分)} </span>
      )}
      {kouhiSet.kouhiSpecial && (
        <span>{kouhiRep(kouhiSet.kouhiSpecial.公費負担者番号)}：{futanRep(value?.特殊公費負担区分)} </span>
      )}
    </div>
  );
}
