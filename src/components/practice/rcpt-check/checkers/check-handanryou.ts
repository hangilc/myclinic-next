import type { RcptVisitError } from "../check";
import { CheckerContext } from "../checker-context";

const includeNames = [
  "尿・糞便等検査判断料",
  "血液学的検査判断料",
  "生化学的検査（１）判断料",
  "生化学的検査（２）判断料",
  "免疫学的検査判断料",
  "微生物学的検査判断料",
];

// 検査判断料（尿・糞便等検査判断料、血液学的検査判断料など）が
// 同月内に重複して算定されていないか確認する。
// 重複分を削除する修正（fix）を提示する。
export async function checkHandanryou(
  visitId: number,
  ctx: CheckerContext,
): Promise<RcptVisitError[]> {
  const shinryouList = await ctx.listShinryouNames(visitId);
  const targets = shinryouList.filter((s) => includeNames.includes(s.name));
  if (targets.length === 0) {
    return [];
  }
  // 同月内の先行する受診で算定済みの判断料を集める
  const at = (await ctx.getVisitedAt(visitId)).substring(0, 10);
  const monthStart = at.substring(0, 8) + "01";
  const prevIds = (
    await ctx.listVisitIdsByDateInterval(monthStart, at)
  ).filter((id) => id < visitId);
  const prevNames = new Set<string>();
  for (const id of prevIds) {
    for (const s of await ctx.listShinryouNames(id)) {
      prevNames.add(s.name);
    }
  }
  const errors: RcptVisitError[] = [];
  for (const t of targets) {
    if (prevNames.has(t.name)) {
      errors.push({
        message: `判断料重複：${t.name}`,
        fixes: [
          {
            label: "重複判断料削除",
            fix: ctx.deleteShinryouFixer(visitId, t.shinryouId),
          },
        ],
      });
    }
  }
  return errors;
}
