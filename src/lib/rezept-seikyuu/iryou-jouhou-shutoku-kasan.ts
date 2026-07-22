import type { VisitEx } from "@/lib/models/visit-ex";
import type { ShinryouMaster } from "@/lib/models/shinryou-master";
import { DateWrapper } from "@/lib/date-wrapper";
import { getVisitEx, listVisitIdByPatientAndMonth } from "@/lib/api";

function hasIryouJouhouShutokuKasan(visit: VisitEx): boolean {
  return visit.shinryouList.some(s =>
    s.master.name.startsWith("医療情報取得加算")
  );
}

/**
 * 指定月で医療情報取得加算（初診）が算定可能かを返す。
 *
 * チェック内容:
 * - 同月に医療情報取得加算（初診・再診問わず）が既に算定されていないこと
 */
export async function checkIryouJouhouShutokuKasanForShoshin(
  patientId: number,
  year: number,
  month: number
): Promise<boolean> {
  const visitIds = await listVisitIdByPatientAndMonth(patientId, year, month);
  for (const id of visitIds) {
    const v = await getVisitEx(id);
    if (hasIryouJouhouShutokuKasan(v)) {
      return false;
    }
  }
  return true;
}

/**
 * 指定月で医療情報取得加算（再診）が算定可能かを返す。
 *
 * チェック内容:
 * - 同月に医療情報取得加算（初診・再診問わず）が既に算定されていないこと
 * - 過去2ヶ月に医療情報取得加算が算定されていないこと（3月に1回の制限）
 */
export async function checkIryouJouhouShutokuKasanForSaishin(
  patientId: number,
  year: number,
  month: number
): Promise<boolean> {
  const visitIds = await listVisitIdByPatientAndMonth(patientId, year, month);
  for (const id of visitIds) {
    const v = await getVisitEx(id);
    if (hasIryouJouhouShutokuKasan(v)) {
      return false;
    }
  }

  const d = DateWrapper.fromYearMonthDay(year, month, 1);
  for (let i = 1; i <= 2; i++) {
    const prev = d.incMonth(-i);
    const ids = await listVisitIdByPatientAndMonth(patientId, prev.getYear(), prev.getMonth());
    for (const id of ids) {
      const v = await getVisitEx(id);
      if (hasIryouJouhouShutokuKasan(v)) {
        return false;
      }
    }
  }

  return true;
}
