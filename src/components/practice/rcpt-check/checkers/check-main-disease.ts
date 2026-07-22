import type { RcptVisitError } from "../check";
import { CheckerContext } from "../checker-context";

const allowedMainDiseases = [
  "糖尿病",
  "高血圧症",
  "高脂血症",
  "高コレステロール血症",
];

// 生活習慣病管理料を算定している受診について、患者メモの主病名が設定されており、
// 適切な病名（糖尿病・高血圧症・高脂血症など）であるか確認する。
// 登録されている病名のうち適切なものを主病名に設定する修正（fix）を提示する。
export async function checkMainDisease(
  visitId: number,
  ctx: CheckerContext,
): Promise<RcptVisitError[]> {
  const names = (await ctx.listShinryouNames(visitId)).map((s) => s.name);
  if (!names.some((n) => n.startsWith("生活習慣病管理料"))) {
    return [];
  }
  const mainDisease = await ctx.getMainDisease();
  if (mainDisease !== undefined && containsAllowed(mainDisease)) {
    return [];
  }
  const at = (await ctx.getVisitedAt(visitId)).substring(0, 10);
  const candidates = (await ctx.listDiseaseNamesAt(at)).filter(containsAllowed);
  const fixes = candidates.map((name) => ({
    label: `'${name}'を主病名とする`,
    fix: ctx.setMainDiseaseFixer(name),
  }));
  const message =
    mainDisease !== undefined
      ? `生活習慣病管理料の主病名が不適切: ${mainDisease}`
      : "生活習慣病管理料の主病名が設定されていません";
  return [{ message, fixes }];
}

function containsAllowed(name: string): boolean {
  for (const allowed of allowedMainDiseases) {
    if (name.indexOf(allowed) >= 0) {
      return true;
    }
  }
  return false;
}
