import type { RcptVisitError } from "../check";
import { CheckerContext } from "../checker-context";
import { DateWrapper } from "@/lib/date-wrapper";
import {
  ShinryouMemoWrapper,
  upsertMemoComment,
} from "@/lib/wrappers/shinryou-memo-wrapper";

const issueDateCode = 850100090;
const byoumeiCode = 830100083;
const RYOUYOU_DOUISHO_NAME = "療養費同意書交付料";

// 療養費同意書交付料の算定について確認する。
// ・前回の算定から所定の期間（約６か月）を経過しているか
// ・交付年月日コメントが付いているか（なければ追加する修正を提示）
// ・病名コメントが付いているか（なければ入力して追加する修正を提示）
export async function checkRyouyouDouisho(
  visitId: number,
  ctx: CheckerContext,
): Promise<RcptVisitError[]> {
  const errors: RcptVisitError[] = [];
  const shinryouList = await ctx.listShinryouNames(visitId);
  for (const shinryou of shinryouList) {
    if (shinryou.name !== RYOUYOU_DOUISHO_NAME) {
      continue;
    }
    const date = (await ctx.getVisitedAt(visitId)).substring(0, 10);
    // 前回の算定からの間隔を確認する
    const fromDate = DateWrapper.from(date)
      .setDay(1)
      .incMonth(-5)
      .setDay(16)
      .asSqlDate();
    const uptoDate = DateWrapper.from(date).incDay(-1).asSqlDate();
    const prevs = await ctx.listVisitIdsByDateInterval(fromDate, uptoDate);
    let lastDate = "";
    for (const prev of prevs) {
      const list = await ctx.listShinryouNames(prev);
      if (list.some((s) => s.name === RYOUYOU_DOUISHO_NAME)) {
        const d = (await ctx.getVisitedAt(prev)).substring(0, 10);
        if (lastDate < d) {
          lastDate = d;
        }
      }
    }
    if (lastDate !== "") {
      const dueDate = kasanStartDate(lastDate);
      errors.push({
        message:
          `療養費同意書交付料算定不可：以前${lastDate}に算定されているので、` +
          `次に算定できるのは、${dueDate}です。`,
        fixes: [],
      });
    }
    // 交付年月日コメント・病名コメントを確認する
    const memo = await ctx.getShinryouMemo(visitId, shinryou.shinryouId);
    const comments = ShinryouMemoWrapper.from(memo).getComments();
    const issueDateFound = comments.some((c) => c.code === issueDateCode);
    const byoumeiFound = comments.some((c) => c.code === byoumeiCode);
    if (!issueDateFound) {
      errors.push({
        message: "療養費同意書交付料算定：交付年月日コメントなし",
        fixes: [
          {
            label: "コメント追加",
            fix: ctx.modifyShinryouMemoFixer(
              visitId,
              shinryou.shinryouId,
              (m) => {
                upsertMemoComment(m, {
                  code: issueDateCode,
                  text: date.replace(/-/g, ""),
                });
              },
            ),
          },
        ],
      });
    }
    if (!byoumeiFound) {
      errors.push({
        message: "療養費同意書交付料算定：病名なし",
        fixes: [
          {
            label: "病名追加",
            fix: async () => {
              const byoumei = prompt("病名（筋麻痺、片麻痺など）：");
              if (byoumei == undefined || byoumei.trim() === "") {
                return;
              }
              await ctx.modifyShinryouMemoFixer(
                visitId,
                shinryou.shinryouId,
                (m) => {
                  upsertMemoComment(m, { code: byoumeiCode, text: byoumei });
                },
              )();
            },
          },
        ],
      });
    }
  }
  return errors;
}

function kasanStartDate(prevDate: string): string {
  const prev = DateWrapper.from(prevDate);
  if (prev.getDay() < 16) {
    return prev.setDay(1).incMonth(5).asSqlDate();
  } else {
    return prev.setDay(1).incMonth(6).asSqlDate();
  }
}
