import type { ResultItem } from "@/lib/onshi-result/ResultItem";
import type { Koukikourei } from "@/lib/models/koukikourei";
import { toHankaku } from "@/lib/zenkaku";

export type KoukikoureiInconsistency =
  | "inconsistent-hokensha-bangou"
  | "inconsistent-hihokensha-bangou"
  | "inconsistent-futanwari";

export function koukikoureiInconsistencyMessage(
  i: KoukikoureiInconsistency,
): string {
  switch (i) {
    case "inconsistent-hokensha-bangou":
      return "保険者番号が一致しません。";
    case "inconsistent-hihokensha-bangou":
      return "被保険者番号が一致しません。";
    case "inconsistent-futanwari":
      return "負担割合が一致しません。";
  }
}

function stripLeadingZero(s: string): string {
  return s.replace(/^[0０]+/, "");
}

export function checkKoukikoureiInconsistency(
  existing: Koukikourei,
  onshi: Koukikourei,
): KoukikoureiInconsistency[] {
  const diff: KoukikoureiInconsistency[] = [];
  if (
    toHankaku(stripLeadingZero(existing.hokenshaBangou)) !==
    toHankaku(stripLeadingZero(onshi.hokenshaBangou))
  ) {
    diff.push("inconsistent-hokensha-bangou");
  }
  if (
    toHankaku(stripLeadingZero(existing.hihokenshaBangou)) !==
    toHankaku(stripLeadingZero(onshi.hihokenshaBangou))
  ) {
    diff.push("inconsistent-hihokensha-bangou");
  }
  if (existing.futanWari !== onshi.futanWari) {
    diff.push("inconsistent-futanwari");
  }
  return diff;
}

// Ported from createHokenFromOnshiResult (koukikourei branch) in
// myclinic-ts onshi-hoken.ts. Returns a Koukikourei with id=0 or an
// error message string if the onshi result is missing required fields.
export function koukikoureiFromOnshi(
  patientId: number,
  r: ResultItem,
): Koukikourei | string {
  const validFrom = r.insuredCardValidDate;
  if (validFrom === undefined) {
    return "保険証の有効期限開始日がありません。";
  }
  const validUpto = r.insuredCardExpirationDate ?? "0000-00-00";
  const hokenshaBangou = r.insurerNumber ?? "";
  if (hokenshaBangou === "") {
    return "保険者番号が取得できません。";
  }
  const hihokenshaBangou = r.insuredIdentificationNumber ?? "";
  if (hihokenshaBangou === "") {
    return "被保険者番号が取得できません。";
  }
  const futanWari = r.koukikoureiFutanWari;
  if (futanWari === undefined) {
    return "後期高齢保険の負担割合が取得できません。";
  }
  return {
    koukikoureiId: 0,
    patientId,
    hokenshaBangou,
    hihokenshaBangou,
    futanWari,
    validFrom,
    validUpto,
  };
}

