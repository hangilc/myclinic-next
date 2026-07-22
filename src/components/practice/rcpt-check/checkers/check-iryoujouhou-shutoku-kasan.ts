import type { RcptVisitError } from "../check";
import { CheckerContext } from "../checker-context";

// 医療情報取得加算（初診）・（再診）が算定されている受診に、
// 対応する初診・再診が同時に算定されているか確認する。
// 算定されていない場合、加算を削除する修正（fix）を提示する。
export async function checkIryoujouhouShutokuKasan(
  visitId: number,
  ctx: CheckerContext,
): Promise<RcptVisitError[]> {
  const errors: RcptVisitError[] = [];
  const shinryouList = await ctx.listShinryouNames(visitId);
  const names = shinryouList.map((s) => s.name);
  for (const shinryou of shinryouList) {
    if (shinryou.name === "医療情報取得加算（初診）") {
      if (!names.some((n) => ctx.isShoshinName(n))) {
        errors.push({
          message:
            "医療情報取得加算（初診）が算定されていますが、初診が同時に算定されていません。",
          fixes: [
            {
              label: "医療情報取得加算（初診）を削除する",
              fix: ctx.deleteShinryouFixer(visitId, shinryou.shinryouId),
            },
          ],
        });
      }
    } else if (shinryou.name === "医療情報取得加算（再診）") {
      if (!names.some((n) => ctx.isSaishinName(n))) {
        errors.push({
          message:
            "医療情報取得加算（再診）が算定されていますが、再診が同時に算定されていません。",
          fixes: [
            {
              label: "医療情報取得加算（再診）を削除する",
              fix: ctx.deleteShinryouFixer(visitId, shinryou.shinryouId),
            },
          ],
        });
      }
    }
  }
  return errors;
}
