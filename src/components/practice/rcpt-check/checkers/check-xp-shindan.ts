import type { RcptVisitError } from "../check";
import { CheckerContext } from "../checker-context";

// 単純撮影（イ）の写真診断には、枚数が必要
// 170000410: 単純撮影（イ）の写真診断
export async function checkXpShindan(
  visitId: number,
  ctx: CheckerContext,
): Promise<RcptVisitError[]> {
  const errors: RcptVisitError[] = [];
  const shinryouList = await ctx.listConductShinryouNames(visitId);
  for (const shinryou of shinryouList) {
    if (shinryou.name === "単純撮影（イ）の写真診断") {
      const memo = await ctx.getConductShinryouMemo(
        visitId,
        shinryou.conductShinryouId,
      );
      if (!checkMemo(memo)) {
        errors.push({
          message: "単純撮影（イ）の写真診断（数量必要）",
          fixes: [{
            label: "数量を追加",
            fix: ctx.modifyConductShinryouMemoFixer(shinryou.conductShinryouId, m => {
              m.amount = 1;
            })
          }]
        })
      }
    }
  }
  return errors;
}

function checkMemo(memo: Record<string, unknown>): boolean {
  return memo.amount !== undefined;
}
