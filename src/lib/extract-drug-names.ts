import type { Text } from "@/lib/models/text";
import { TextWrapper } from "@/lib/wrappers/text-wrapper";

export function extractDrugNames(texts: Text[]): string[] {
  const names: string[] = [];
  for (const text of texts) {
    const wrap = new TextWrapper(text);
    const memo = wrap.getMemo();
    if (memo) {
      for (const group of memo.shohou.RP剤情報グループ) {
        for (const drug of group.薬品情報グループ) {
          names.push(drug.薬品レコード.薬品名称);
        }
      }
    }
  }
  return names;
}
