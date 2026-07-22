import type { RcptVisitError } from "../check";
import { CheckerContext } from "../checker-context";

let allowedDuplicateNames: string[] = [
  "非特異的ＩｇＥ定量",
  "非特異的ＩｇＥ半定量",
  "診療情報提供料（１）",
];

// 同一受診内で同じ診療行為が重複して算定されていないか確認する。
// （非特異的ＩｇＥ定量など、重複算定が許される診療行為は除く。）
// 重複分を削除する修正（fix）を提示する。
export async function checkDuplicate(
  visitId: number,
  ctx: CheckerContext,
): Promise<RcptVisitError[]> {
  const errors: RcptVisitError[] = [];
  const shinryouList = await ctx.listShinryouNames(visitId);
  const codeMap: Record<number, { shinryouId: number; name: string }[]> = {};
  for (const s of shinryouList) {
    if (allowedDuplicateNames.indexOf(s.name) >= 0) {
      continue;
    }
    const bind = codeMap[s.shinryoucode];
    if (bind) {
      bind.push(s);
    } else {
      codeMap[s.shinryoucode] = [s];
    }
  }
  for (const key in codeMap) {
    const list = codeMap[key];
    if (list.length > 1) {
      const dups = list.slice(1);
      const fixers = dups.map((d) =>
        ctx.deleteShinryouFixer(visitId, d.shinryouId),
      );
      errors.push({
        message: `重複：${list[0].name}`,
        fixes: [
          {
            label: "重複診療行為の削除",
            fix: async () => {
              for (const f of fixers) {
                await f();
              }
            },
          },
        ],
      });
    }
  }
  return errors;
}
