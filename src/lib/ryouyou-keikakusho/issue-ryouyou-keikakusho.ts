import type { Patient } from "@/lib/models/patient";
import { PatientMemoWrapper } from "@/lib/wrappers/patient-memo-wrapper";
import {
  getClinicInfo,
  getRyouyouKeikakushoMasterText,
  saveRyouyouKeikakushoMasterText,
  createPdfFile,
  uploadPatientImage,
} from "@/lib/api";
import { portalTmpFileUrl } from "@/lib/denshi-shohou/presc-api";
import {
  mkFormData,
  type FormData,
  getMostRecent,
  effectiveFormDataOf,
} from "./form-data";
import {
  mkRyouyouKeikakushoData,
  type RyouyouKeikakushoData,
} from "@/lib/drawer/forms/ryouyou-keikakusho/ryouyou-keikakusho-data";
import { drawRyouyouKeikakusho202606 } from "@/lib/drawer/forms/ryouyou-keikakusho/ryouyou-keikakusho-2026-06";
import { DateWrapper } from "@/lib/date-wrapper";
import type { Op } from "@/lib/drawer/compiler/op";
import { printApi } from "@/lib/drawer/print-api";
import { toaster } from "@/lib/toaster";

interface Task {
  label: string;
  exec: () => Promise<void>;
}

export async function issueRyouyouKeikakusho(patient: Patient): Promise<boolean> {
  try {
    const raw = await getRyouyouKeikakushoMasterText(patient.patientId);
    let history: Partial<FormData>[] = Array.isArray(raw) ? raw : [];
    const clinicInfo = await getClinicInfo();
    const currentDate = DateWrapper.fromDate(new Date());
    const shouldCreateContinuous = shouldCreateContinuousKeikakusho(
      history,
      currentDate,
    );
    if (shouldCreateContinuous.length === 0) {
      alert("現在、新しい療養計画書を発行する必要はありません。");
      return false;
    }
    // For 初回 (no history), derive 主病 from the patient memo
    if (history.length === 0) {
      const diseases = diseasesFromMemo(patient);
      if (!diseases) {
        alert("主病が患者メモに設定されていません。");
        return false;
      }
      // Store disease selection for createFormData to use
      (patient as Patient & { _diseases?: typeof diseases })._diseases = diseases;
    }
    const doctorName = clinicInfo.doctorName ?? "";
    const tasks = cvtToTasks(patient, shouldCreateContinuous, history, doctorName);
    const taskPrompt = `実行しますか？\n${tasks.map((t) => t.label).join("\n")}`;
    if (confirm(taskPrompt)) {
      toaster.create({
        title: "療養計画書の印刷を開始しました。",
        type: "info",
        duration: 3000,
      });
      for (const task of tasks) {
        await task.exec();
      }
      return true;
    }
    return false;
  } catch (error) {
    console.error("Error issuing ryouyou keikakusho:", error);
    alert("療養計画書の発行中にエラーが発生しました。");
    return false;
  }
}

function diseasesFromMemo(
  patient: Patient,
): { diabetes: boolean; hypertension: boolean; hyperlipidemia: boolean } | null {
  const mainDisease = new PatientMemoWrapper(patient.memo).getMainDisease();
  if (mainDisease === undefined) return null;
  return {
    diabetes: mainDisease.includes("糖尿病"),
    hypertension: mainDisease.includes("高血圧"),
    hyperlipidemia:
      mainDisease.includes("脂質異常症") ||
      mainDisease.includes("高脂血症") ||
      mainDisease.includes("高コレステロール血症"),
  };
}

function cvtToTasks(
  patient: Patient,
  dates: DateWrapper[],
  history: Partial<FormData>[],
  doctorName: string,
): Task[] {
  const tasks: Task[] = [];
  let currentHistory = history;
  dates.forEach((date, index) => {
    const labels: string[] = [];
    const procs: (() => Promise<unknown>)[] = [];
    const formData = createFormData(patient, date, currentHistory);
    const eff = effectiveFormDataOf(formData);
    const newHistory = [eff, ...currentHistory];
    labels.push("保存");
    procs.push(async () => {
      await saveRyouyouKeikakushoMasterText(
        patient.patientId,
        newHistory,
      );
    });
    labels.push("ＰＤＦ保存");
    const ops = createOpsInternal(formData, patient, doctorName);
    procs.push(async () => {
      await generateAndSavePdf(patient, ops, formData.mode);
    });
    const isLast = index === dates.length - 1;
    if (isLast) {
      labels.push("印刷");
      procs.push(async () => {
        try {
          const pref = await printApi.getPrintPref("ryouyou");
          const setting = pref && pref !== "手動" ? pref : "";
          await printApi.printDrawer({ setup: [], pages: [ops] }, setting);
        } catch (e) {
          console.error("印刷エラー:", e);
          alert("印刷に失敗しました。");
        }
      });
    }
    const exec = async () => {
      for (const proc of procs) {
        await proc();
      }
    };
    currentHistory = newHistory;
    const label = `${date.asSqlDate()}:${labels.join("・")}`;
    tasks.push({ label, exec });
  });
  return tasks;
}

function shouldCreateContinuousKeikakusho(
  history: Partial<FormData>[],
  currentDate: DateWrapper,
): DateWrapper[] {
  if (history.length === 0) {
    return [currentDate];
  }

  const lastFormData = getMostRecent(history);
  if (!lastFormData) {
    return [];
  }

  const lastIssueDate = lastFormData.issueDate;
  if (!lastIssueDate) {
    return [];
  }

  let lastDate = DateWrapper.from(lastIssueDate);
  let iter = 0;
  const result: DateWrapper[] = [];
  while (iter++ < 4) {
    let adjustedLastDate = lastDate;
    if (lastDate.getDay() > 28) {
      adjustedLastDate = lastDate.setDay(28);
    }
    const fourMonthsLater = adjustedLastDate.incMonth(4);
    const firstDay = fourMonthsLater.setDay(1);
    const lastDay = fourMonthsLater.getLastDayOfSameMonth();
    if (firstDay.isAfter(currentDate)) {
      return result;
    } else if (lastDay.isBefore(currentDate)) {
      result.push(fourMonthsLater);
      lastDate = fourMonthsLater;
    } else {
      result.push(currentDate);
      return result;
    }
  }
  throw new Error("Too many iterations.");
}

function createFormData(
  patient: Patient,
  date: DateWrapper,
  history: Partial<FormData>[],
): FormData {
  const formData = mkFormData();
  formData.patientId = patient.patientId;
  formData.issueDate = date.asSqlDate();
  formData.mode = history.length > 0 ? "keizoku" : "shokai";

  if (history.length > 0) {
    const lastFormData = getMostRecent(history);
    if (lastFormData) {
      if (lastFormData.diseaseDiabetes !== undefined)
        formData.diseaseDiabetes = lastFormData.diseaseDiabetes;
      if (lastFormData.diseaseHypertension !== undefined)
        formData.diseaseHypertension = lastFormData.diseaseHypertension;
      if (lastFormData.diseaseHyperlipidemia !== undefined)
        formData.diseaseHyperlipidemia = lastFormData.diseaseHyperlipidemia;
      if (lastFormData.immediates) {
        Object.assign(formData.immediates, lastFormData.immediates);
      }
      // Copy checkbox states
      if (lastFormData.shokujiCheck !== undefined) formData.shokujiCheck = lastFormData.shokujiCheck;
      if (lastFormData.shokujiChecks) Object.assign(formData.shokujiChecks, lastFormData.shokujiChecks);
      if (lastFormData.shokujiYukkuri !== undefined) formData.shokujiYukkuri = lastFormData.shokujiYukkuri;
      if (lastFormData.undouCheck !== undefined) formData.undouCheck = lastFormData.undouCheck;
      if (lastFormData.undouChecks) Object.assign(formData.undouChecks, lastFormData.undouChecks);
      if (lastFormData.undouWalking !== undefined) formData.undouWalking = lastFormData.undouWalking;
      if (lastFormData.undouEveryDay !== undefined) formData.undouEveryDay = lastFormData.undouEveryDay;
      if (lastFormData.undouIntensityBreath !== undefined) formData.undouIntensityBreath = lastFormData.undouIntensityBreath;
      if (lastFormData.tabakoCheck !== undefined) formData.tabakoCheck = lastFormData.tabakoCheck;
      if (lastFormData.tabakoChecks) Object.assign(formData.tabakoChecks, lastFormData.tabakoChecks);
      if (lastFormData.sonotaCheck !== undefined) formData.sonotaCheck = lastFormData.sonotaCheck;
      if (lastFormData.sonotaChecks) Object.assign(formData.sonotaChecks, lastFormData.sonotaChecks);
      if (lastFormData.kensaDate !== undefined) formData.kensaDate = lastFormData.kensaDate;
      if (lastFormData.kensaChecks) Object.assign(formData.kensaChecks, lastFormData.kensaChecks);
    }
  } else {
    // 初回 — use disease selection from prompt
    const diseases = (patient as Patient & { _diseases?: { diabetes: boolean; hypertension: boolean; hyperlipidemia: boolean } })._diseases;
    if (diseases) {
      formData.diseaseDiabetes = diseases.diabetes;
      formData.diseaseHypertension = diseases.hypertension;
      formData.diseaseHyperlipidemia = diseases.hyperlipidemia;
      // Apply disease-based defaults
      if (diseases.diabetes) {
        formData.immediates["mokuhyou-HbA1c"] = "7.0";
        formData.immediates["mokuhyou-達成目標"] = "HbA1c の値を 7.0 以下にコントロールする。";
        formData.immediates["mokuhyou-行動目標"] = DEFAULT_BEHAVIOR_GOAL;
      }
      if (diseases.hypertension) {
        formData.immediates["mokuhyou-BP"] = "130/80";
        const prev = formData.immediates["mokuhyou-達成目標"] ?? "";
        formData.immediates["mokuhyou-達成目標"] = prev + "血圧の平均を 130/80 以下にコントロールする。";
        if (!formData.immediates["mokuhyou-行動目標"]) formData.immediates["mokuhyou-行動目標"] = DEFAULT_BEHAVIOR_GOAL;
        formData.shokujiChecks["juuten-食事-食塩・調味料を控える-mark"] = true;
        formData.shokujiCheck = true;
      }
      if (diseases.hyperlipidemia) {
        const prev = formData.immediates["mokuhyou-達成目標"] ?? "";
        formData.immediates["mokuhyou-達成目標"] = prev + "ＬＤＬコレステロールの値を 140 以下にコントロールする。";
        if (!formData.immediates["mokuhyou-行動目標"]) formData.immediates["mokuhyou-行動目標"] = DEFAULT_BEHAVIOR_GOAL;
      }
    }
  }
  formData.immediates["issue-times"] = (history.length + 1).toString();
  return formData;
}

const DEFAULT_BEHAVIOR_GOAL = "現在の食事、運動を継続する。現在の処方の服用を継続する。";

function createOpsInternal(formData: FormData, patient: Patient, doctorName: string): Op[] {
  const data = mkRyouyouKeikakushoData();
  data["医師氏名"] = doctorName;
  populatePatientInfo(data, patient, formData);
  populateIssueDate(data, formData);
  populateDiseases(data, formData);
  populateCheckboxes(data, formData);
  populateImmediateValues(data, formData);
  data["初回-mark"] = formData.mode === "shokai" ? "1" : "";
  data["継続-mark"] = formData.mode === "keizoku" ? "1" : "";
  if (formData.mode === "keizoku") {
    data["患者署名省略-mark"] = "1";
  }
  return drawRyouyouKeikakusho202606(data);
}

export function createOps(formData: FormData, patient: Patient, doctorName?: string): Op[] {
  return createOpsInternal(formData, patient, doctorName ?? "");
}

function populatePatientInfo(
  data: RyouyouKeikakushoData,
  patient: Patient,
  formData: FormData,
): void {
  data["patient-name"] = `${patient.lastName}${patient.firstName}`;
  if (patient.sex === "M") {
    data["patient-sex-male"] = "1";
  } else {
    data["patient-sex-female"] = "1";
  }
  const birthDate = DateWrapper.from(patient.birthday);
  switch (birthDate.getGengou()) {
    case "明治": data["birthdate-gengou-meiji"] = "1"; break;
    case "大正": data["birthdate-gengou-taishou"] = "1"; break;
    case "昭和": data["birthdate-gengou-shouwa"] = "1"; break;
    case "平成": data["birthdate-gengou-heisei"] = "1"; break;
    case "令和": data["birthdate-gengou-reiwa"] = "1"; break;
  }
  data["birthdate-nen"] = birthDate.getNen().toString();
  data["birthdate-month"] = birthDate.getMonth().toString();
  data["birthdate-day"] = birthDate.getDay().toString();
  const age = birthDate.getAgeAt(formData.issueDate || new Date());
  data["patient-age"] = age.toString();
}

function populateIssueDate(
  data: RyouyouKeikakushoData,
  formData: FormData,
): void {
  if (/^\d{4}-\d{2}-\d{2}$/.test(formData.issueDate)) {
    const d = DateWrapper.from(formData.issueDate);
    data["issue-year"] = d.getYear().toString();
    data["issue-month"] = d.getMonth().toString();
    data["issue-day"] = d.getDay().toString();
  }
  data["issue-times"] = formData.immediates["issue-times"] || "1";
}

function populateDiseases(
  data: RyouyouKeikakushoData,
  formData: FormData,
): void {
  data["disease-diabetes"] = formData.diseaseDiabetes ? "1" : "";
  data["disease-hypertension"] = formData.diseaseHypertension ? "1" : "";
  data["disease-hyperlipidemia"] = formData.diseaseHyperlipidemia ? "1" : "";
}

function populateCheckboxes(
  data: RyouyouKeikakushoData,
  formData: FormData,
): void {
  if (formData.shokujiCheck) data["juuten-食事-mark"] = "1";
  for (const [key, val] of Object.entries(formData.shokujiChecks)) {
    if (val && key in data) (data as unknown as Record<string, string>)[key] = "1";
  }
  if (formData.shokujiYukkuri) data["juuten-食事-食べ方-ゆっくり食べる"] = "1";
  if (formData.undouCheck) data["juuten-運動-mark"] = "1";
  for (const [key, val] of Object.entries(formData.undouChecks)) {
    if (val && key in data) (data as unknown as Record<string, string>)[key] = "1";
  }
  if (formData.undouWalking) data["juuten-運動-ウォーキング-mark"] = "1";
  if (formData.undouEveryDay) data["juuten-運動-ほぼ毎日"] = "1";
  if (formData.undouIntensityBreath) data["juuten-運動-息がはずむが会話が可能な強さ"] = "1";
  if (formData.tabakoCheck) data["juuten-たばこ-mark"] = "1";
  for (const [key, val] of Object.entries(formData.tabakoChecks)) {
    if (val && key in data) (data as unknown as Record<string, string>)[key] = "1";
  }
  if (formData.sonotaCheck) data["juuten-その他-mark"] = "1";
  for (const [key, val] of Object.entries(formData.sonotaChecks)) {
    if (val && key in data) (data as unknown as Record<string, string>)[key] = "1";
  }
  for (const [key, val] of Object.entries(formData.kensaChecks)) {
    if (val && key in data) (data as unknown as Record<string, string>)[key] = "1";
  }
}

function populateImmediateValues(
  data: RyouyouKeikakushoData,
  formData: FormData,
): void {
  for (const [key, value] of Object.entries(formData.immediates)) {
    if (key in data && value !== undefined) {
      (data as unknown as Record<string, string>)[key] = value;
    }
  }
}

async function generateAndSavePdf(
  patient: Patient,
  ops: Op[],
  mode: string,
): Promise<void> {
  const timestamp = DateWrapper.fromDate(new Date()).getTimeStamp();
  const filename = `${patient.patientId}-ryouyou-keikaku-${mode}-${timestamp}.pdf`;
  await createPdfFile(ops, "A4", filename);
  const result = await fetch(portalTmpFileUrl(filename));
  if (result.ok) {
    const buf = await result.arrayBuffer();
    const formData = new FormData();
    const blob = new Blob([buf], { type: "application/pdf" });
    formData.append("uploadfile-1", blob, filename);
    await uploadPatientImage(patient.patientId, formData);
  }
}
