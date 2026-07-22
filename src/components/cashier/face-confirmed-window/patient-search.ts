import type { Patient } from "@/lib/models/patient";
import type { ResultItem } from "@/lib/onshi-result/ResultItem";
import {
  listPatientByBirthday,
  listPatientByOnshiName,
  searchPatient as apiSearchPatient,
} from "@/lib/api";
import { convertHankakuKatakanaToZenkakuHiragana } from "@/lib/zenkaku";
import { resolveOnshiPatient } from "./onshi-patient-matcher";

export { resolveOnshiPatient } from "./onshi-patient-matcher";

// Composite patient lookup driven by an onshi ResultItem. Combines three
// strategies (kanji name, yomi, onshi-name memo tag) and filters by birthdate.
// Ported from face-confirm-window.ts:searchPatient in myclinic-ts.
export async function searchPatientByOnshi(
  name: string,
  yomi: string | undefined,
  birthdate: string,
): Promise<Patient[]> {
  const byName = (await apiSearchPatient(name)).filter(
    (p) => name === `${p.lastName}　${p.firstName}`,
  );
  const patients: Patient[] = [...byName];
  const add = (p: Patient) => {
    if (!patients.some((q) => q.patientId === p.patientId)) {
      patients.push(p);
    }
  };
  if (yomi) {
    (await apiSearchPatient(yomi))
      .filter((p) => yomi === `${p.lastNameYomi} ${p.firstNameYomi}`)
      .forEach(add);
  }
  (await listPatientByOnshiName(name)).forEach(add);
  return patients.filter((p) => p.birthday === birthdate);
}

export function searchPatientByResultItem(r: ResultItem): Promise<Patient[]> {
  const yomi = r.nameKana
    ? convertHankakuKatakanaToZenkakuHiragana(r.nameKana)
    : undefined;
  return searchPatientByOnshi(r.name, yomi, r.birthdate);
}

// Cascading patient resolution:
// 1. Exact name match (among birthday-matched patients)
// 2. memo["onshi-name"] match (among birthday-matched patients)
// 3. Not found → caller must ask user

export type PatientResolveResult =
  | { kind: "found"; patient: Patient }
  | { kind: "not-found"; candidates: Patient[] };

export async function resolvePatientFromOnshi(
  resultItem: ResultItem,
): Promise<PatientResolveResult> {
  const byBirthday = await listPatientByBirthday(resultItem.birthdate);
  const matched = resolveOnshiPatient(resultItem, byBirthday);
  if (matched) return { kind: "found", patient: matched };
  return { kind: "not-found", candidates: byBirthday };
}
