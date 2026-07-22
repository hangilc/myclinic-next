import type { RcptVisitError } from "../check";
import { CheckerContext } from "../checker-context";

const TARGET_NAME = "生活習慣病管理料２";
const GAIRAI_DATA_NAME = "外来データ提出加算（生活習慣病管理料１・２）";

// 生活習慣病管理料２が月１回のみ算定されているか確認する。
// ２回以上算定されている場合、２回目以降（同一受診の外来データ提出加算も含めて）を
// 削除する修正（fix）を提示する。
export async function checkSeikatsuKanriOnce(
  visitId: number,
  ctx: CheckerContext,
): Promise<RcptVisitError[]> {
  const shinryouList = await ctx.listShinryouNames(visitId);
  if (!shinryouList.some((s) => s.name === TARGET_NAME)) {
    return [];
  }
  // 同月内の先行する受診で既に算定されているか
  const at = (await ctx.getVisitedAt(visitId)).substring(0, 10);
  const monthStart = at.substring(0, 8) + "01";
  const prevIds = (
    await ctx.listVisitIdsByDateInterval(monthStart, at)
  ).filter((id) => id < visitId);
  let prevHas = false;
  for (const id of prevIds) {
    if ((await ctx.listShinryouNames(id)).some((s) => s.name === TARGET_NAME)) {
      prevHas = true;
      break;
    }
  }
  if (!prevHas) {
    return [];
  }
  const toDelete = shinryouList.filter(
    (s) => s.name === TARGET_NAME || s.name === GAIRAI_DATA_NAME,
  );
  const fixers = toDelete.map((s) =>
    ctx.deleteShinryouFixer(visitId, s.shinryouId),
  );
  return [
    {
      message: `${TARGET_NAME}は月１回のみ算定可`,
      fixes: [
        {
          label: `${toDelete.length}件削除`,
          fix: async () => {
            for (const f of fixers) {
              await f();
            }
          },
        },
      ],
    },
  ];
}
