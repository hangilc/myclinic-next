import type { RcptVisitError } from "../check";
import { CheckerContext } from "../checker-context";

// 請求項目（診療行為・薬剤・処置）が一つもない受診を検出する。
export async function checkNonEmptyMeisai(
  visitId: number,
  ctx: CheckerContext,
): Promise<RcptVisitError[]> {
  if ((await ctx.countBillingItems(visitId)) === 0) {
    return [{ message: "請求項目がありません。", fixes: [] }];
  }
  return [];
}
