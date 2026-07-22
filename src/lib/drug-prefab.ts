import type {
  RP剤情報,
  剤形レコード,
  用法レコード,
  用法補足レコード,
  薬品情報,
} from "./denshi-shohou/presc-info";
import { createEmptyRP剤情報 } from "./denshi-shohou/presc-info-helper";
import { createEmpty薬品情報 } from "./denshi-helper";

export interface PrescOfPrefab {
  剤形レコード: 剤形レコード;
  用法レコード: 用法レコード;
  用法補足レコード?: 用法補足レコード[];
  薬品情報グループ: [薬品情報];
}

export interface DrugPrefab {
  id: string;
  presc: PrescOfPrefab;
  alias: string[];
  tag: string[];
  comment: string;
}

export function emptyDrugPrefab(): DrugPrefab {
  const group = createEmptyRP剤情報();
  const drug = createEmpty薬品情報();
  group.薬品情報グループ.push(drug);
  return {
    id: crypto.randomUUID(),
    presc: convertRP剤情報ToPrescOfPrefab(group),
    alias: [],
    tag: [],
    comment: "",
  };
}

export function convertRP剤情報ToPrescOfPrefab(group: RP剤情報): PrescOfPrefab {
  if (group.薬品情報グループ.length !== 1) {
    throw new Error("cannot convert to PrescOfPrefab (number of drugs is not one)");
  }
  const drug: 薬品情報 = { ...group.薬品情報グループ[0] };
  delete (drug as any).負担区分レコード;
  return {
    剤形レコード: group.剤形レコード,
    用法レコード: group.用法レコード,
    用法補足レコード: group.用法補足レコード,
    薬品情報グループ: [drug],
  };
}

export function prefabToRP剤情報(prefab: DrugPrefab): RP剤情報 {
  return {
    剤形レコード: { ...prefab.presc.剤形レコード },
    用法レコード: { ...prefab.presc.用法レコード },
    用法補足レコード: prefab.presc.用法補足レコード?.map(r => ({ ...r })),
    薬品情報グループ: prefab.presc.薬品情報グループ.map(d => ({
      薬品レコード: { ...d.薬品レコード },
      不均等レコード: d.不均等レコード ? { ...d.不均等レコード } : undefined,
      薬品補足レコード: d.薬品補足レコード?.map(s => ({ ...s })),
    })),
  };
}

export function searchDrugPrefab(
  fab: DrugPrefab[],
  name: string
): DrugPrefab[] {
  const result: DrugPrefab[] = [];
  for (const entry of fab) {
    if (entry.presc.薬品情報グループ[0].薬品レコード.薬品名称.includes(name)) {
      result.push(entry);
    } else {
      for (const a of entry.alias) {
        if (a.includes(name)) {
          result.push(entry);
          break;
        }
      }
    }
  }
  return result;
}
