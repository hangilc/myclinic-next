import type { RcptVisitError } from "../check";
import { CheckerContext } from "../checker-context";

const SEIKATSU_NAME = "生活習慣病管理料２";
const GAIRAI_DATA_NAME = "外来データ提出加算（生活習慣病管理料１・２）";

// 外来データ提出加算（生活習慣病管理料１・２）が算定されている受診に、
// 生活習慣病管理料２が同時に算定されているか確認する。
// 生活習慣病管理料２を追加する修正と、外来データ提出加算を削除する修正を提示する。
export async function checkGairaiDataNeedsSeikatsu(
  visitId: number,
  ctx: CheckerContext,
): Promise<RcptVisitError[]> {
  const shinryouList = await ctx.listShinryouNames(visitId);
  const gairai = shinryouList.find((s) => s.name === GAIRAI_DATA_NAME);
  if (!gairai) {
    return [];
  }
  if (shinryouList.some((s) => s.name === SEIKATSU_NAME)) {
    return [];
  }
  const at = (await ctx.getVisitedAt(visitId)).substring(0, 10);
  return [
    {
      message: `${GAIRAI_DATA_NAME}には${SEIKATSU_NAME}が必要`,
      fixes: [
        {
          label: `${SEIKATSU_NAME}を追加`,
          fix: ctx.enterShinryouFixer(visitId, ctx.getSeikatsuKanri2Code(at)),
        },
        {
          label: `${GAIRAI_DATA_NAME}を削除`,
          fix: ctx.deleteShinryouFixer(visitId, gairai.shinryouId),
        },
      ],
    },
  ];
}
