import type { RcptVisitError } from "../check";
import { CheckerContext } from "../checker-context";

const SHOSHIN_KASAN = "医療情報取得加算（初診）";
const SAISHIN_KASAN = "医療情報取得加算（再診）";

// 医療情報取得加算（初診）と医療情報取得加算（再診）が
// 同月に両方算定されていないか確認する。
export async function checkIryouJohoShutokuShoshinSaishin(
  visitId: number,
  ctx: CheckerContext,
): Promise<RcptVisitError[]> {
  const names = (await ctx.listShinryouNames(visitId)).map((s) => s.name);
  const hasShoshinKasan = names.includes(SHOSHIN_KASAN);
  const hasSaishinKasan = names.includes(SAISHIN_KASAN);
  const message =
    "医療情報取得加算（初診）と医療情報取得加算（再診）は同月に両方は算定できません。";
  if (!hasShoshinKasan && !hasSaishinKasan) {
    return [];
  }
  if (hasShoshinKasan && hasSaishinKasan) {
    return [{ message, fixes: [] }];
  }
  // 同月内の先行する受診でもう一方の加算が算定されていないか
  const opposite = hasShoshinKasan ? SAISHIN_KASAN : SHOSHIN_KASAN;
  const at = (await ctx.getVisitedAt(visitId)).substring(0, 10);
  const monthStart = at.substring(0, 8) + "01";
  const prevIds = (
    await ctx.listVisitIdsByDateInterval(monthStart, at)
  ).filter((id) => id < visitId);
  for (const id of prevIds) {
    if ((await ctx.listShinryouNames(id)).some((s) => s.name === opposite)) {
      return [{ message, fixes: [] }];
    }
  }
  return [];
}
