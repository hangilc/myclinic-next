import { findAvailableKoukikourei, findAvailableShahokokuho } from "@/lib/api";
import { onshiConfirmHoken } from "@/lib/onshi/onshi-confirm";
import type { Appoint } from "@/lib/models/appoint";

export type ConfirmError =
  | ""
  | "保険重複"
  | "確認不成功"
  | "患者番号なし"
  | "情報不一致"
  | "保険なし";

export interface ConfirmStatus {
  isDone: boolean;
  error: ConfirmError;
  message: string;
}

export function initConfirm(): ConfirmStatus {
  return { isDone: false, error: "", message: "準備中" };
}

export function getPatientRep(appoint: Appoint): string {
  let rep = "";
  if (appoint.patientId > 0) rep += `(${appoint.patientId}) `;
  return rep + appoint.patientName;
}

export async function confirmAppoint(
  appoint: Appoint,
  date: string,
): Promise<ConfirmStatus> {
  try {
    if (appoint.patientId <= 0) {
      return { isDone: true, error: "患者番号なし", message: "患者番号なし" };
    }
    const [shaho, kouki] = await Promise.all([
      findAvailableShahokokuho(appoint.patientId, date),
      findAvailableKoukikourei(appoint.patientId, date),
    ]);
    if (shaho && kouki) {
      return { isDone: true, error: "保険重複", message: "保険重複" };
    }
    const hoken = shaho ?? kouki;
    if (!hoken) {
      return { isDone: true, error: "保険なし", message: "保険なし" };
    }
    const result = await onshiConfirmHoken(hoken, date);
    if (result.ok) {
      return { isDone: true, error: "", message: "確認成功" };
    }
    if (result.error === "inconsistent") {
      return {
        isDone: true,
        error: "情報不一致",
        message: result.messages.join(" / "),
      };
    }
    return {
      isDone: true,
      error: "確認不成功",
      message: "確認不成功" + (result.message ? ` ${result.message}` : ""),
    };
  } catch (ex) {
    return {
      isDone: true,
      error: "確認不成功",
      message: "確認不成功 " + (ex instanceof Error ? ex.message : String(ex)),
    };
  }
}
