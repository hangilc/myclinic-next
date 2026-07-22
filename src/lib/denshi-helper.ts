import type { 不均等レコード, 薬品情報, 負担区分レコード } from "./denshi-shohou/presc-info";
import { toHankaku } from "./zenkaku";

export function drugKouhiRep(rec: 負担区分レコード): string {
  const parts: string[] = [];
  function rep(label: string, value: boolean | undefined) {
    if (value === undefined) {
      return;
    }
    const s = value ? "適用" : "不適用";
    parts.push(`${label}${s}`);
  }
  rep("第一公費", rec.第一公費負担区分);
  rep("第二公費", rec.第二公費負担区分);
  rep("第三公費", rec.第三公費負担区分);
  rep("特殊公費", rec.特殊公費負担区分);
  return parts.join("・");
}

export function serializeUneven(r: 不均等レコード | undefined): string {
  if (r) {
    const parts: string[] = [r.不均等１回目服用量, r.不均等２回目服用量];
    [r.不均等３回目服用量, r.不均等４回目服用量, r.不均等５回目服用量].forEach(
      (e) => {
        if (e) {
          parts.push(e);
        }
      }
    );
    return parts.join("-");
  } else {
    return "";
  }
}

export function deserializeUneven(s: string): 不均等レコード | undefined {
  s = s.trim();
  if (s === "") {
    return undefined;
  }
  s = toHankaku(s);
  const parts: string[] = [];
  for (const e of s.split(/\s*-\s*/)) {
    const f = parseFloat(e);
    if (isNaN(f)) {
      throw new Error(`数値でありません: ${e}`);
    }
    parts.push(f.toString());
  }
  if (parts.length < 2) {
    throw new Error(`分割数が少なすぎます（２つ以上必要）`);
  }
  return {
    不均等１回目服用量: parts[0],
    不均等２回目服用量: parts[1],
    不均等３回目服用量: parts[2],
    不均等４回目服用量: parts[3],
    不均等５回目服用量: parts[4],
  };
}

export function createEmpty薬品情報(): 薬品情報 {
  return {
    薬品レコード: {
      情報区分: "医薬品",
      薬品コード種別: "レセプト電算処理システム用コード",
      薬品コード: "",
      薬品名称: "",
      分量: "",
      力価フラグ: "薬価単位",
      単位名: ""
    }
  };
}
