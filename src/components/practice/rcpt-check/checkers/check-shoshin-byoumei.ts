import type { Disease } from "@/lib/models/disease";
import type { RcptVisitError } from "../check";
import { CheckerContext } from "../checker-context";

// 初診を算定している受診時に、病名が登録されているか確認する。
// また、初診なのに以前から継続している病名が残っていないかも確認する。
export async function checkShoshinByoumei(
  visitId: number,
  ctx: CheckerContext,
): Promise<RcptVisitError[]> {
  const names = (await ctx.listShinryouNames(visitId)).map((s) => s.name);
  if (!names.some((n) => ctx.isShoshinName(n))) {
    return [];
  }
  const at = (await ctx.getVisitedAt(visitId)).substring(0, 10);
  const ds = await ctx.listDiseaseAt(at);
  if (ds.length === 0) {
    return [{ message: "初診時に病名がありません", fixes: [] }];
  }
  if (hasPrevDisease(ds, at)) {
    return [{ message: "初診時に以前からの病名が残っています", fixes: [] }];
  }
  return [];
}

function hasPrevDisease(ds: Disease[], at: string): boolean {
  for (let d of ds) {
    if (d.startDate < at) {
      return true;
    }
  }
  return false;
}
