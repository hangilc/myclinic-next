import type { RcptVisitError } from "../check";
import { CheckerContext } from "../checker-context";

const okNames = [
  "療養費同意書交付料",
  "診療情報提供料（１）",
  "訪問看護指示料",
];

// 各受診に初診・再診のいずれかが一つだけ算定されているか確認する。
// （療養費同意書交付料など、初診・再診なしで算定できる例外を除く。）
export async function checkShoshinSaishin(
  visitId: number,
  ctx: CheckerContext,
): Promise<RcptVisitError[]> {
  const shinryouList = await ctx.listShinryouNames(visitId);
  const list = shinryouList.filter(
    (s) => ctx.isShoshinName(s.name) || ctx.isSaishinName(s.name),
  );
  if (list.length > 1) {
    const names = list.map((s) => s.name);
    return [
      { message: `初診再診重複（${names.join("・")}）`, fixes: [] },
    ];
  } else if (list.length === 0) {
    if (shinryouList.length === 1 && okNames.includes(shinryouList[0].name)) {
      return [];
    }
    return [{ message: "初診・再診なし", fixes: [] }];
  }
  return [];
}
