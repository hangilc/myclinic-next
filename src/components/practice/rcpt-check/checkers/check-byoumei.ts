import type { Disease } from "@/lib/models/disease";
import type { RcptVisitError } from "../check";
import { CheckerContext } from "../checker-context";

// 対応する病名が必要な診療行為について、その病名が受診時に登録されているか確認する。
// 一部の診療行為は関連する病名がないと算定できないため、不足しているものを検出し、
// 期待される病名を登録する修正（fix）を提示する。
export async function checkByoumei(
  visitId: number,
  ctx: CheckerContext,
): Promise<RcptVisitError[]> {
  const errors: RcptVisitError[] = [];
  const names = (await ctx.listShinryouNames(visitId)).map((s) => s.name);
  const at = (await ctx.getVisitedAt(visitId)).substring(0, 10);
  // ＨｂＡ１ｃ検査には糖尿病関連の病名が必要。
  if (names.includes("ＨｂＡ１ｃ")) {
    const ds = await ctx.listDiseaseAt(at);
    if (!hasDiabetes(ds)) {
      errors.push({
        message: "ＨｂＡ１ｃの病名がありません",
        fixes: [
          {
            label: "病名「糖尿病の疑い」を追加",
            fix: ctx.enterDiseaseFixer(2500013, [8002], at),
          },
        ],
      });
    }
  }
  // ＰＳＡ検査には前立腺癌の病名が必要。
  if (names.includes("ＰＳＡ")) {
    const ds = await ctx.listDiseaseAt(at);
    if (!hasProstateCancer(ds)) {
      errors.push({
        message: "前立腺癌の病名がありません",
        fixes: [
          {
            label: "病名「前立腺癌」を追加",
            fix: ctx.enterDiseaseFixer(1859003, [8002], at),
          },
        ],
      });
    }
  }
  return errors;
}

function hasDiabetes(ds: Disease[]): boolean {
  for (let d of ds) {
    const shoubyoumeicode = d.shoubyoumeicode;
    if (shoubyoumeicode === 2500013) {
      return true;
    }
  }
  return false;
}

function hasProstateCancer(ds: Disease[]): boolean {
  for (let d of ds) {
    const shoubyoumeicode = d.shoubyoumeicode;
    if (shoubyoumeicode === 1859003) {
      return true;
    }
  }
  return false;
}
