import type { RcptVisitError } from "../check";
import { CheckerContext } from "../checker-context";
import {
  addMemoComment,
  ShinryouMemoWrapper,
} from "@/lib/wrappers/shinryou-memo-wrapper";

// 単純撮影（アナログ撮影）には、枚数と部位が必要
// 170001910: 単純撮影（アナログ撮影）
export async function checkXpSatsuei(
  visitId: number,
  ctx: CheckerContext,
): Promise<RcptVisitError[]> {
  const errors: RcptVisitError[] = [];
  const shinryouList = await ctx.listConductShinryouNames(visitId);
  for (const shinryou of shinryouList) {
    if (shinryou.name === "単純撮影（アナログ撮影）") {
      const memo = await ctx.getConductShinryouMemo(
        visitId,
        shinryou.conductShinryouId,
      );
      if(!checkMemo(memo)) {
        errors.push({
          message: "単純撮影（アナログ撮影）（数量、コメント必要）",
          fixes: [{
            label: "コメントを追加",
            fix: ctx.modifyConductShinryouMemoFixer(shinryou.conductShinryouId, m => {
              m.amount = 1;
              addMemoComment(m, { code: 820181220, text: "" });
            })
          }]
        })
      }
    }
  }
  return errors;
}

function checkMemo(memo: Record<string, unknown>): boolean {
  return (
    Number(memo.amount) === 1 &&
    ShinryouMemoWrapper.from(memo)
      .getComments()
      .some((c) => c.code === 820181220 && c.text === "")
  );
}
