import type { RcptVisitError } from "../check";
import { CheckerContext } from "../checker-context";

// 再診を算定している受診時に、有効な病名が登録されているか確認する。
export async function checkSaishinByoumei(
  visitId: number,
  ctx: CheckerContext,
): Promise<RcptVisitError[]> {
  const names = (await ctx.listShinryouNames(visitId)).map((s) => s.name);
  if (!names.some((n) => ctx.isSaishinName(n))) {
    return [];
  }
  const at = (await ctx.getVisitedAt(visitId)).substring(0, 10);
  const ds = await ctx.listDiseaseAt(at);
  if (ds.length === 0) {
    return [{ message: "再診時、病名がありません", fixes: [] }];
  }
  return [];
}
