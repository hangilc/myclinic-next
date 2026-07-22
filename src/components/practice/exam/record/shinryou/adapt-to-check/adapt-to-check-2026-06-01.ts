import { AdaptToCheckContext } from "./adapt-to-check-context";
import { ShinryouCheckProc } from "./adapt-to-check-resolver";

export async function adaptToCheck(
  name: string,
  checked: boolean,
  ctx: AdaptToCheckContext,
): Promise<ShinryouCheckProc[]> {
  const procs: ShinryouCheckProc[] = [];
  function add(name: string, check: boolean) {
    procs.push({ name, check });
  }
  if( name === "初診料" ){
    add("物価対応料１（外来・在宅物価対応料）（初診時）イ", checked);
    const c1 = await ctx.countInThisMonth("電子的診療情報連携体制整備加算２（初診）");
    const c2 = await ctx.countInThisMonth("電子的診療情報連携体制整備加算（再診）");
    if( c1 + c2 === 0 ){
      add("電子的診療情報連携体制整備加算２（初診）", checked);
    }
  } else if( name === "再診料"){
    add("物価対応料１（外来・在宅物価対応料）（再診時等）ロ", checked);
    const c1 = await ctx.countInThisMonth("電子的診療情報連携体制整備加算２（初診）");
    const c2 = await ctx.countInThisMonth("電子的診療情報連携体制整備加算（再診）");
    if( c1 + c2 === 0 ){
      add("電子的診療情報連携体制整備加算（再診）", checked);
    }
  } else if( name === "生活習慣病管理料２" ){
    const main = await ctx.getMainDisease();
    if( main ){
      if( main.includes("糖尿病") ){
        add("充実管理加算１（生活習慣病管理料２）（糖尿病）", checked);
      } else if( main.includes("高血圧") ){
        add("充実管理加算１（生活習慣病管理料２）（高血圧症）", checked);
      } else if( main.includes("高脂血") || main.includes("高コレステロール") || main.includes("脂質異常") ){
        add("充実管理加算１（生活習慣病管理料２）（脂質異常症）", checked);
      }
    }
  }
  return procs;
}
