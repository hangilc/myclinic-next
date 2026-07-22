import type { RcptVisitError } from "../check";
import { CheckerContext } from "../checker-context";

// 各受診にオンライン資格確認の記録があるか確認する。
export async function checkOnshi(
  visitId: number,
  ctx: CheckerContext,
): Promise<RcptVisitError[]> {
  if (await ctx.hasOnshi(visitId)) {
    return [];
  }
  return [{ message: "オンライン資格確認なし", fixes: [] }];
}
