import type { OnshiResult } from "@/lib/onshi-result/result";
import type { ResultItem } from "@/lib/onshi-result/ResultItem";
import type { Patient } from "@/lib/models/patient";
import type { Shahokokuho } from "@/lib/models/shahokokuho";
import type { Koukikourei } from "@/lib/models/koukikourei";
import type { Kouhi } from "@/lib/models/kouhi";
import { convertHankakuKatakanaToZenkakuHiragana } from "@/lib/zenkaku";
import { DateWrapper } from "@/lib/date-wrapper";
import { resolvePatientFromOnshi } from "@/components/cashier/face-confirmed-window/patient-search";
import { resolveHoken as resolveHokenImpl } from "@/components/cashier/face-confirmed-window/hoken-resolver";

// ---- OnshiPatient ----

export class OnshiPatient {
  name: string;
  lastName: string;
  firstName: string;
  lastNameYomi: string;
  firstNameYomi: string;
  birthday: string;
  sex: string;
  address: string;

  constructor(r: ResultItem) {
    const [lastName, firstName] = r.name.split("　");
    const [lastNameYomi, firstNameYomi] = r.nameKana
      ? r.nameKana.split(" ")
      : ["", ""];
    this.name = r.name;
    this.lastName = lastName ?? "";
    this.firstName = firstName ?? "";
    this.lastNameYomi = lastNameYomi ?? "";
    this.firstNameYomi = firstNameYomi ?? "";
    this.birthday = r.birthdate;
    this.sex = r.sex === "男" ? "M" : "F";
    this.address = r.address ?? "";
  }

  fullName(): string {
    return `${this.lastName} ${this.firstName}`;
  }

  fullYomi(): string {
    return `${this.lastNameYomi} ${this.firstNameYomi}`;
  }

  birthdayRep(): string {
    try {
      return DateWrapper.from(this.birthday).render(
        (d) => `${d.gengou}${d.nen}年${d.month}月${d.day}日`,
      );
    } catch {
      return this.birthday;
    }
  }

  toPatient(): Patient {
    return {
      patientId: 0,
      lastName: this.lastName,
      firstName: this.firstName,
      lastNameYomi: convertHankakuKatakanaToZenkakuHiragana(this.lastNameYomi),
      firstNameYomi: convertHankakuKatakanaToZenkakuHiragana(this.firstNameYomi),
      sex: this.sex,
      birthday: this.birthday,
      address: this.address,
      phone: "",
    };
  }
}

// ---- state ----

export type FaceConfirmState =
  | { kind: "initial" }
  | {
      kind: "patient-not-found";
      resultItem: ResultItem;
      candidates: Patient[];
    }
  | {
      kind: "resolved";
      patient: Patient;
      hoken: Shahokokuho | Koukikourei;
      kouhiList: Kouhi[];
      isNewHoken: boolean;
    }
  | { kind: "failure"; message: string };

// ---- transitions ----

export function initialStateFromResult(result: OnshiResult): FaceConfirmState {
  const list = result.resultList;
  if (list.length !== 1) {
    return {
      kind: "failure",
      message:
        list.length === 0 ? "資格確認結果なし" : "複数の資格確認結果",
    };
  }
  return { kind: "initial" };
}

// Full resolution: patient search (cascading) → hoken check (auto-fix).
// Returns the final state to render.
export async function resolveAll(
  resultItem: ResultItem,
): Promise<FaceConfirmState> {
  try {
    const patientResult = await resolvePatientFromOnshi(resultItem);
    if (patientResult.kind === "not-found") {
      return {
        kind: "patient-not-found",
        resultItem,
        candidates: patientResult.candidates,
      };
    }
    return resolveHokenToState(patientResult.patient, resultItem);
  } catch (e) {
    return { kind: "failure", message: String(e) };
  }
}

// Resolve hoken for a known patient → return resolved or failure state.
export async function resolveHokenToState(
  patient: Patient,
  resultItem: ResultItem,
): Promise<FaceConfirmState> {
  try {
    const at = DateWrapper.fromDate(new Date()).asSqlDate();
    const result = await resolveHokenImpl(patient, resultItem, at);
    if (result.kind === "error") {
      return { kind: "failure", message: result.message };
    }
    return {
      kind: "resolved",
      patient,
      hoken: result.hoken,
      kouhiList: result.kouhiList,
      isNewHoken: result.isNew,
    };
  } catch (e) {
    return { kind: "failure", message: String(e) };
  }
}
