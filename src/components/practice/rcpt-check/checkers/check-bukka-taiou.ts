import type { RcptVisitError } from "../check";
import { CheckerContext } from "../checker-context";

// 初診料には物価対応料１（外来・在宅物価対応料）（初診時）イが、
// 再診料には物価対応料１（外来・在宅物価対応料）（再診時等）ロが必要。
// 物価対応料を追加する修正（fix）を提示する。
// 逆に、物価対応料が算定されているのに対応する初診料・再診料がない場合も検出し、
// 物価対応料を削除する修正と初診料・再診料を追加する修正を提示する。
const BUKKA_SHOSHIN_NAME = "物価対応料１（外来・在宅物価対応料）（初診時）イ";
const BUKKA_SHOSHIN_CODE = 180819910;
const BUKKA_SAISHIN_NAME = "物価対応料１（外来・在宅物価対応料）（再診時等）ロ";
const BUKKA_SAISHIN_CODE = 180820010;

interface BukkaPair {
  kind: string;
  isKindName: (ctx: CheckerContext, name: string) => boolean;
  getKindCode: (ctx: CheckerContext, at: string) => number;
  bukkaName: string;
  bukkaCode: number;
}

const bukkaPairs: BukkaPair[] = [
  {
    kind: "初診料",
    isKindName: (ctx, name) => ctx.isShoshinName(name),
    getKindCode: (ctx, at) => ctx.getShoshinCode(at),
    bukkaName: BUKKA_SHOSHIN_NAME,
    bukkaCode: BUKKA_SHOSHIN_CODE,
  },
  {
    kind: "再診料",
    isKindName: (ctx, name) => ctx.isSaishinName(name),
    getKindCode: (ctx, at) => ctx.getSaishinCode(at),
    bukkaName: BUKKA_SAISHIN_NAME,
    bukkaCode: BUKKA_SAISHIN_CODE,
  },
];

export async function checkBukkaTaiou(
  visitId: number,
  ctx: CheckerContext,
): Promise<RcptVisitError[]> {
  const at = (await ctx.getVisitedAt(visitId)).substring(0, 10);
  if( at < "2026-06-01" ) {
    return [];
  }
  const errors: RcptVisitError[] = [];
  const shinryouList = await ctx.listShinryouNames(visitId);
  const names = shinryouList.map((s) => s.name);
  console.log("names", names);
  for (const pair of bukkaPairs) {
    const hasKind = names.some((n) => pair.isKindName(ctx, n));
    const bukka = shinryouList.find((s) => s.name === pair.bukkaName);
    if (hasKind && bukka === undefined) {
      errors.push({
        message: `${pair.kind}には${pair.bukkaName}が必要`,
        fixes: [
          {
            label: `${pair.bukkaName}を追加`,
            fix: ctx.enterShinryouFixer(visitId, pair.bukkaCode),
          },
        ],
      });
    } else if (!hasKind && bukka !== undefined) {
      errors.push({
        message: `${pair.bukkaName}には${pair.kind}が必要`,
        fixes: [
          {
            label: `${pair.bukkaName}を削除`,
            fix: ctx.deleteShinryouFixer(visitId, bukka.shinryouId),
          },
          {
            label: `${pair.kind}を追加`,
            fix: ctx.enterShinryouFixer(visitId, pair.getKindCode(ctx, at)),
          },
        ],
      });
    }
  }
  return errors;
}
