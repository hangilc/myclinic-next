import type { ResultItem } from "@/lib/onshi-result/ResultItem";
import type { Shahokokuho } from "@/lib/models/shahokokuho";
import { toHankaku } from "@/lib/zenkaku";

export type ShahokokuhoInconsistency =
  | "inconsistent-hokensha-bangou"
  | "inconsistent-hihokensha-kigou"
  | "inconsistent-hihokensha-bangou"
  | "inconsistent-edaban"
  | "inconsistent-honnin-kazoku"
  | "inconsistent-kourei";

export function shahokokuhoInconsistencyMessage(
  i: ShahokokuhoInconsistency,
): string {
  switch (i) {
    case "inconsistent-hokensha-bangou":
      return "保険者番号が一致しません。";
    case "inconsistent-hihokensha-kigou":
      return "被保険者記号が一致しません。";
    case "inconsistent-hihokensha-bangou":
      return "被保険者番号が一致しません。";
    case "inconsistent-edaban":
      return "枝番が一致しません。";
    case "inconsistent-honnin-kazoku":
      return "本人・家族が一致しません。";
    case "inconsistent-kourei":
      return "高齢受給割合が一致しません。";
  }
}

export function checkShahokokuhoInconsistency(
  existing: Shahokokuho,
  onshi: Shahokokuho,
): ShahokokuhoInconsistency[] {
  const diff: ShahokokuhoInconsistency[] = [];
  if (existing.hokenshaBangou !== onshi.hokenshaBangou) {
    diff.push("inconsistent-hokensha-bangou");
  }
  if (toHankaku(existing.hihokenshaKigou) !== toHankaku(onshi.hihokenshaKigou)) {
    diff.push("inconsistent-hihokensha-kigou");
  }
  if (
    toHankaku(existing.hihokenshaBangou) !== toHankaku(onshi.hihokenshaBangou)
  ) {
    diff.push("inconsistent-hihokensha-bangou");
  }
  if (toHankaku(existing.edaban) !== toHankaku(onshi.edaban)) {
    diff.push("inconsistent-edaban");
  }
  if (existing.koureiStore !== onshi.koureiStore) {
    diff.push("inconsistent-kourei");
  }
  if (existing.honninStore !== onshi.honninStore) {
    diff.push("inconsistent-honnin-kazoku");
  }
  return diff;
}

// Ported from createHokenFromOnshiResult (shahokokuho branch) in
// myclinic-ts onshi-hoken.ts. Returns a Shahokokuho with id=0 or an
// error message string if the onshi result is missing required fields.
export function shahokokuhoFromOnshi(
  patientId: number,
  r: ResultItem,
): Shahokokuho | string {
  const validFrom = r.insuredCardValidDate;
  if (validFrom === undefined) {
    return "保険証の有効期限開始日がありません。";
  }
  const validUpto = r.insuredCardExpirationDate ?? "0000-00-00";
  const hokenshaBangou = r.insurerNumber ?? "";
  if (hokenshaBangou === "") {
    return "保険者番号が取得できません。";
  }
  const hokenshaNumber = parseInt(hokenshaBangou);
  if (isNaN(hokenshaNumber)) {
    return "保険者番号が数値でありません。" + hokenshaBangou;
  }
  const hihokenshaBangou = r.insuredIdentificationNumber ?? "";
  if (hihokenshaBangou === "") {
    return "被保険者番号が取得できません。";
  }
  const hihokenshaKigou = r.insuredCardSymbol ?? "";
  const honninStore = r.honninStore;
  if (honninStore === undefined) {
    return "本人・家族の情報が得られませんでした。";
  }
  const kourei = r.elderlyRecipientCertificateInfo;
  let koureiStore: number;
  if (kourei === undefined) {
    koureiStore = 0;
  } else {
    if (kourei.futanWari === undefined) {
      return "高齢受給者証の負担割合が取得できません。";
    }
    koureiStore = kourei.futanWari;
  }
  const edaban = r.insuredBranchNumber ?? "";
  return {
    shahokokuhoId: 0,
    patientId,
    hokenshaBangou: hokenshaNumber,
    hihokenshaKigou,
    hihokenshaBangou,
    honninStore,
    validFrom,
    validUpto,
    koureiStore,
    edaban,
  };
}

