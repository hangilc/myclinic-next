import { checkOnshi } from "./checkers/check-onshi";
import { checkMainDisease } from "./checkers/check-main-disease";
import { checkXpSatsuei } from "./checkers/check-xp-satsuei";
import { checkXpShindan } from "./checkers/check-xp-shindan";
import { checkGlucoseSelfMeasuring } from "./checkers/check-glucose-self-measuring";
import { checkDuplicate } from "./checkers/check-duplicate";
import { checkHandanryou } from "./checkers/check-handanryou";
import { checkShoshinSaishin } from "./checkers/check-shoshin-saishin";
import { checkRyouyouDouisho } from "./checkers/check-ryouyou-douisho";
import { checkShoshinByoumei } from "./checkers/check-shoshin-byoumei";
import { checkIryoujouhouShutokuKasan } from "./checkers/check-iryoujouhou-shutoku-kasan";
import { checkSaishinByoumei } from "./checkers/check-saishin-byoumei";
import { checkByoumei } from "./checkers/check-byoumei";
import { checkNonEmptyMeisai } from "./checkers/check-non-empty-meisai";
import { checkIryouJohoShutokuShoshinSaishin } from "./checkers/check-iryou-joho-shutoku-shosin-saishin";
import { checkGairaiSeikactsuConflict } from "./checkers/check-gairai-seikatsu-conflict";
import { checkSeikatsuKanriOnce } from "./checkers/check-seikatsu-kanri-once";
import { checkGairaiDataNeedsSeikatsu } from "./checkers/check-gairai-data-needs-seikatsu";
import { checkSeikatsuNeedsGairaiData } from "./checkers/check-seikatsu-needs-gairai-data";
import { checkBukkaTaiou } from "./checkers/check-bukka-taiou";
import { checkEnsureShohousenryou } from "./checkers/check-ensure-shohousenryou";
import { checkCystatinC } from "./checkers/check-cystatin-c";
import { CheckerContext, CheckerContextImpl } from "./checker-context";
import { getVisit } from "@/lib/api";

export interface RcptVisitFix {
  label: string;
  fix: () => Promise<void>;
}

export interface RcptVisitError {
  message: string;
  fixes: RcptVisitFix[];
}

export type RcptVisitChecker = (visitId: number, ctx: CheckerContext) => Promise<RcptVisitError[]>;

const rcptCheckers: RcptVisitChecker[] = [
  checkXpSatsuei,
  checkXpShindan,
  checkOnshi,
  checkMainDisease,
  checkGlucoseSelfMeasuring,
  checkDuplicate,
  checkHandanryou,
  checkShoshinSaishin,
  checkRyouyouDouisho,
  checkIryoujouhouShutokuKasan,
  checkShoshinByoumei,
  checkSaishinByoumei,
  checkByoumei,
  checkNonEmptyMeisai,
  checkIryouJohoShutokuShoshinSaishin,
  checkGairaiSeikactsuConflict,
  checkSeikatsuKanriOnce,
  checkGairaiDataNeedsSeikatsu,
  checkSeikatsuNeedsGairaiData,
  checkBukkaTaiou,
  checkEnsureShohousenryou,
  checkCystatinC,
];

export async function checkForRcptVisits(
  visitIds: number[],
): Promise<RcptVisitError[]> {
  visitIds = [...visitIds].sort();
  if( visitIds.length === 0 ){
    return [];
  }
  const first = await getVisit(visitIds[0]);
  const patientId = first.patientId;
  const ctx = new CheckerContextImpl(patientId);
  const errors: RcptVisitError[] = [];
  for (const visitId of visitIds) {
    const visit = await getVisit(visitId);
    if( visit.patientId !== patientId ){
      throw new Error("inconsistent patientId");
    }
    for (const chk of rcptCheckers) {
      // 個々のチェッカーの失敗が全体（および請求チェックの再実行→表示更新）を
      // 壊さないよう、チェッカー単位で例外を捕捉してエラーとして表示する。
      try {
        const errs = await chk(visitId, ctx);
        errors.push(...errs);
      } catch (ex) {
        const message = ex instanceof Error ? ex.message : String(ex);
        errors.push({
          message: `チェック失敗（${chk.name || "checker"}）：${message}`,
          fixes: [],
        });
      }
    }
  }
  return errors;
}
