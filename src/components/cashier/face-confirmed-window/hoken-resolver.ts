import type { Patient } from "@/lib/models/patient";
import type { ResultItem } from "@/lib/onshi-result/ResultItem";
import type { Kouhi } from "@/lib/models/kouhi";
import {
  listAvailableShahokokuho,
  listAvailableKoukikourei,
  listAvailableKouhi,
  updateShahokokuho,
  updateKoukikourei,
  enterShahokokuho,
  enterKoukikourei,
} from "@/lib/api";
import { DateWrapper } from "@/lib/date-wrapper";
import { isKoukikourei } from "@/lib/rezept/helper";
import { shahokokuhoFromOnshi } from "./shahokokuho-search";
import { koukikoureiFromOnshi } from "./koukikourei-search";
import {
  resolveOnshiHoken,
  type AvailableHoken,
} from "./onshi-hoken-matcher";

export type { AvailableHoken } from "./onshi-hoken-matcher";
export { resolveOnshiHoken } from "./onshi-hoken-matcher";

export type HokenResolveResult =
  | {
      kind: "resolved";
      hoken: AvailableHoken;
      kouhiList: Kouhi[];
      isNew: boolean;
    }
  | { kind: "error"; message: string };

// Orchestrator: build onshi hoken, fetch available, delegate match to
// resolveOnshiHoken, invalidate unmatched, register new if no match.
export async function resolveHoken(
  patient: Patient,
  resultItem: ResultItem,
  at: string,
): Promise<HokenResolveResult> {
  const insurerNumber = parseInt(resultItem.insurerNumber ?? "0");
  if (isNaN(insurerNumber) || insurerNumber === 0) {
    return { kind: "error", message: "保険者番号が取得できません。" };
  }

  const onshiBuilt: AvailableHoken | string = isKoukikourei(insurerNumber)
    ? koukikoureiFromOnshi(patient.patientId, resultItem)
    : shahokokuhoFromOnshi(patient.patientId, resultItem);
  if (typeof onshiBuilt === "string") {
    return { kind: "error", message: onshiBuilt };
  }

  const [availShaho, availKouki] = await Promise.all([
    listAvailableShahokokuho(patient.patientId, at),
    listAvailableKoukikourei(patient.patientId, at),
  ]);
  const available: AvailableHoken[] = [...availShaho, ...availKouki];

  let [matched, unmatched] = resolveOnshiHoken(onshiBuilt, available);

  const yesterday = DateWrapper.from(at).incDay(-1).asSqlDate();
  for (const h of unmatched) {
    if ("shahokokuhoId" in h) {
      await updateShahokokuho({ ...h, validUpto: yesterday });
    } else {
      await updateKoukikourei({ ...h, validUpto: yesterday });
    }
  }

  let isNew = false;
  if (matched === null) {
    if ("shahokokuhoId" in onshiBuilt) {
      matched = await enterShahokokuho(onshiBuilt);
    } else {
      matched = await enterKoukikourei(onshiBuilt);
    }
    isNew = true;
  }

  const kouhiList = await listAvailableKouhi(patient.patientId, at);
  return { kind: "resolved", hoken: matched, kouhiList, isNew };
}
