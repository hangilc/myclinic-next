import type { RcptVisitError } from "../check";
import { CheckerContext } from "../checker-context";

// 外来管理加算と生活習慣病管理料が同一受診で同時に算定されていないか確認する。
export async function checkGairaiSeikactsuConflict(
  visitId: number,
  ctx: CheckerContext,
): Promise<RcptVisitError[]> {
  const names = (await ctx.listShinryouNames(visitId)).map((s) => s.name);
  const hasGairaiKanriKasan = names.includes("外来管理加算");
  const hasSeikactsuShukanbyoKanri = names.some((n) =>
    n.startsWith("生活習慣病管理料"),
  );
  if (hasGairaiKanriKasan && hasSeikactsuShukanbyoKanri) {
    return [
      {
        message: "外来管理加算と生活習慣病管理料は同時に算定できません",
        fixes: [],
      },
    ];
  }
  return [];
}
