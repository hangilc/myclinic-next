import type { RcptVisitError } from "../check";
import { CheckerContext } from "../checker-context";
import type { RezeptComment } from "@/lib/rezept/rezept-types";
import {
  ShinryouMemoWrapper,
  upsertMemoComment,
} from "@/lib/wrappers/shinryou-memo-wrapper";

// シスタチンＣ（160177250）を算定した場合、レセプトに以下いずれかの
// コメントが必要。
// ・初回（当該患者で初めての算定）：初回（シスタチンＣ）820190021
// ・２回目以降：前回実施年月日（シスタチンＣ）850190021 に前回実施年月日を記載
// 初回か否かは、患者の visit_shinryou で当該コードの過去の算定日があるかで判定する。
const CYSTATIN_C_CODE = 160177250;
const SHOKAI_COMMENT_CODE = 820190021; // 初回（シスタチンＣ）
const PREV_DATE_COMMENT_CODE = 850190021; // 前回実施年月日（シスタチンＣ）

export async function checkCystatinC(
  visitId: number,
  ctx: CheckerContext,
): Promise<RcptVisitError[]> {
  const shinryouList = await ctx.listShinryouNames(visitId);
  const targets = shinryouList.filter(
    (s) => s.shinryoucode === CYSTATIN_C_CODE,
  );
  if (targets.length === 0) return [];

  const currentDate = (await ctx.getVisitedAt(visitId)).substring(0, 10);
  // 当該患者の過去の算定日（今回受診日より前）。
  const dates = await ctx.listShinryouDatesByCode(CYSTATIN_C_CODE);
  const priorDates = dates.filter((d) => d < currentDate);
  const isShokai = priorDates.length === 0;
  const expected: RezeptComment = isShokai
    ? { code: SHOKAI_COMMENT_CODE, text: "" }
    : {
        code: PREV_DATE_COMMENT_CODE,
        text: priorDates[priorDates.length - 1].replace(/-/g, ""),
      };
  const label = isShokai
    ? "初回（シスタチンＣ）"
    : `前回実施年月日（シスタチンＣ）：${expected.text}`;

  const errors: RcptVisitError[] = [];
  for (const shinryou of targets) {
    const memo = await ctx.getShinryouMemo(visitId, shinryou.shinryouId);
    const comments = ShinryouMemoWrapper.from(memo).getComments();
    const present = comments.some(
      (c) => c.code === expected.code && c.text === expected.text,
    );
    if (present) continue;
    errors.push({
      message: `シスタチンＣ：${label}のコメントが必要です。`,
      fixes: [
        {
          label: "コメントを追加",
          fix: ctx.modifyShinryouMemoFixer(
            visitId,
            shinryou.shinryouId,
            (m) => {
              upsertMemoComment(m, expected);
            },
          ),
        },
      ],
    });
  }
  return errors;
}
