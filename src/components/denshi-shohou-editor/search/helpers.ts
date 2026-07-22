import type { RP剤情報, 薬品情報 } from "@/lib/denshi-shohou/presc-info";
import type { Text } from "@/lib/models/text";
import type { Visit } from "@/lib/models/visit";
import { TextWrapper } from "@/lib/wrappers/text-wrapper";
import { parseShohou } from "@/lib/denshi-shohou/parse-shohou3";
import { getRP剤情報FromGroup } from "@/lib/denshi-shohou/denshi-tmpl";
import { deepCloneRP剤情報 } from "@/lib/denshi-shohou/presc-info";
import { DateWrapper } from "@/lib/date-wrapper";
import { drugDisp } from "@/lib/denshi-shohou/disp/disp-util";

export interface PrevSearchItem {
  title: string;
  groups: RP剤情報[];
}

export function textToPrevSearchItem(text: Text, visit: Visit): PrevSearchItem {
  const title = DateWrapper.from(visit.visitedAt).render((d) =>
    `${d.gengou}${d.nen}年${d.month}月${d.day}日`
  );
  const groups = textToDrugGroups(text);
  return { title, groups };
}

export function textToDrugGroups(text: Text): RP剤情報[] {
  const wrap = TextWrapper.fromModel(text);
  const memo = wrap.getMemo();
  if (memo) {
    return memo.shohou.RP剤情報グループ;
  } else {
    try {
      const shohou = parseShohou(text.content);
      if (typeof shohou !== "string") {
        return shohou.groups.map((g) => getRP剤情報FromGroup(g));
      }
    } catch (e) {
      console.error("Failed to parse shohou text:", e);
    }
  }
  return [];
}

export function isShohouText(text: Text): boolean {
  const wrap = TextWrapper.fromModel(text);
  if (wrap.getMemo()?.kind === "shohou") return true;
  const reProlog = /^院外処方[ 　]*\nＲｐ）[ 　]*/;
  return reProlog.test(text.content);
}

export function listDrugNames(items: PrevSearchItem[]): string[] {
  const names: string[] = [];
  const seen: Record<string, boolean> = {};
  for (const item of items) {
    for (const group of item.groups) {
      for (const drug of group.薬品情報グループ) {
        const name = drug.薬品レコード.薬品名称;
        if (name !== "" && !seen[name]) {
          names.push(name);
          seen[name] = true;
        }
      }
    }
  }
  return names;
}

export function filterItemsByDrugName(
  items: PrevSearchItem[],
  name: string
): PrevSearchItem[] {
  return items.filter((item) =>
    item.groups.some((group) =>
      group.薬品情報グループ.some(
        (drug) => drug.薬品レコード.薬品名称 === name
      )
    )
  );
}

export function prevDrugRep(
  drug: 薬品情報,
  selectedName: string | undefined
): string {
  let text = drugDisp(drug);
  if (selectedName) {
    return text.replaceAll(
      selectedName,
      `<span style="color: red">${selectedName}</span>`
    );
  }
  return text;
}

export function cloneGroups(groups: RP剤情報[]): RP剤情報[] {
  return groups.map(deepCloneRP剤情報);
}
