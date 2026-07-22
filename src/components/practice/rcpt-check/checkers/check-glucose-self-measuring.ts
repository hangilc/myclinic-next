import type { RcptVisitError } from "../check";
import { CheckerContext } from "../checker-context";
import type { RezeptComment } from "@/lib/rezept/rezept-types";
import {
  addMemoComment,
  ShinryouMemoWrapper,
} from "@/lib/wrappers/shinryou-memo-wrapper";
import { toHankaku } from "@/lib/zenkaku";

// 血糖自己測定器加算（６０回以上）（１型糖尿病の患者等を除く）
// shinryoucode = 114007410 を算定した場合には、
// 診療行為に対してコメントをくわえなければならない。
const commentCode = 842100048;

export async function checkGlucoseSelfMeasuring(
  visitId: number,
  ctx: CheckerContext,
): Promise<RcptVisitError[]> {
  const errors: RcptVisitError[] = [];
  const shinryouList = await ctx.listShinryouNames(visitId);
  for (const shinryou of shinryouList) {
    if (shinryou.shinryoucode === 114007410) {
      const memo = await ctx.getShinryouMemo(visitId, shinryou.shinryouId);
      const comments = ShinryouMemoWrapper.from(memo).getComments();
      const com = findComment(comments);
      if (com) {
        const message = checkComment(com);
        if (message) {
          errors.push({ message, fixes: [] });
        }
      } else {
        errors.push({
          message: "血糖自己測定器加算（６０回以上）: 該当コメントがありません。",
          fixes: [
            {
              label: "コメントを追加します",
              fix: ctx.modifyShinryouMemoFixer(
                visitId,
                shinryou.shinryouId,
                (m) => {
                  addMemoComment(m, createFixComment());
                },
              ),
            },
          ],
        });
      }
    }
  }
  return errors;
}

function createFixComment(): RezeptComment {
  return {
    code: commentCode,
    text: "６０",
  };
}

function checkComment(comment: RezeptComment): string | undefined {
  const text = comment.text;
  if (text == undefined) {
    return "血糖自己測定器加算（６０回以上）: 該当コメントが不適切です（no text）。";
  }
  const hankaku = toHankaku(text);
  if (/^\d+$/.test(hankaku)) {
    const days = parseInt(hankaku);
    if (days >= 60) {
      return undefined;
    } else {
      return "血糖自己測定器加算（６０回以上）: 該当コメントが不適切です（less than 60）。";
    }
  } else {
    return "血糖自己測定器加算（６０回以上）: 該当コメントが不適切です（not integer）。";
  }
}

function findComment(comments: RezeptComment[]): RezeptComment | undefined {
  for (const c of comments) {
    if (c.code === commentCode) {
      return c;
    }
  }
  return undefined;
}
