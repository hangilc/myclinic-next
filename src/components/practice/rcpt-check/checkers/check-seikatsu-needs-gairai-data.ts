import type { RcptVisitError } from "../check";
import { CheckerContext } from "../checker-context";
import {
  dxKasanAppliedSchema,
  resolveDxKasanLevel,
  type DxKasanApplied,
} from "@/lib/models/dx-kasan";

const SEIKATSU_NAME = "生活習慣病管理料２";
const GAIRAI_DATA_NAME = "外来データ提出加算（生活習慣病管理料１・２）";

// 生活習慣病管理料２が算定されている受診に、外来データ提出加算
// （生活習慣病管理料１・２）が同時に算定されているか確認する
// （config "gairai-data-kasan" が有効で、ＤＸ加算設定が受診日に適用される場合のみ）。
// 外来データ提出加算を追加する修正（fix）を提示する。
export async function checkSeikatsuNeedsGairaiData(
  visitId: number,
  ctx: CheckerContext,
): Promise<RcptVisitError[]> {
  const enabled = await ctx.getConfig("gairai-data-kasan");
  if (enabled !== true) return [];
  const at = (await ctx.getVisitedAt(visitId)).substring(0, 10);
  // 外来データ提出加算（生活習慣病管理料１・２）は2026-05-28までで廃止
  if (at > "2026-05-28") return [];
  const shinryouList = await ctx.listShinryouNames(visitId);
  if (!shinryouList.some((s) => s.name === SEIKATSU_NAME)) return [];
  const dxSeries = await loadDxKasanSeries(ctx);
  const level = resolveDxKasanLevel(dxSeries, at);
  if (level === undefined) return [];
  if (shinryouList.some((s) => s.name === GAIRAI_DATA_NAME)) return [];
  return [
    {
      message: `${SEIKATSU_NAME}には${GAIRAI_DATA_NAME}が必要`,
      fixes: [
        {
          label: `${GAIRAI_DATA_NAME}を追加`,
          fix: ctx.enterShinryouFixer(visitId, ctx.getGairaiDataKasanCode(at)),
        },
      ],
    },
  ];
}

async function loadDxKasanSeries(
  ctx: CheckerContext,
): Promise<DxKasanApplied[]> {
  const value = await ctx.getConfig("dx-kasan");
  if (!value) return [];
  const parsed = dxKasanAppliedSchema.array().safeParse(value);
  return parsed.success ? parsed.data : [];
}
