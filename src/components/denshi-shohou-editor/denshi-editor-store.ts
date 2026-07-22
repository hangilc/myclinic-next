import { DateWrapper } from "@/lib/date-wrapper";
import { KouhiSet } from "@/lib/denshi-shohou/kouhi-set";
import type { PrescInfoData, RP剤情報, 薬品情報, 備考レコード, 提供診療情報レコード, 検査値データ等レコード } from "@/lib/denshi-shohou/presc-info";
import { getConfig, searchIyakuhinMaster, listIyakuhinMasterByIppanmei, selectUsageMasterByUsageName } from "@/lib/api";
import { create } from "zustand";
import { produce } from "immer";

type WorkareaType = null | "edit-drug" | "batch" | "search" | "valid-upto" | "edit-bikou" | "edit-clinical-info" | "edit-exam-info" | "group-reorder" | "drug-reorder" | "drug-name-conv" | "drug-usage-conv" | "drug-prefab";

function uninitializedData(): PrescInfoData {
  return new Proxy({} as PrescInfoData, {
    get(_, prop) {
      throw new Error(`PrescInfoData not initialized (accessed: ${String(prop)})`);
    },
  });
}

type StoreState = {
  title: string;
  data: PrescInfoData;
  at: string;
  kouhiSet: KouhiSet | null;
  errors: (string | { kind: string; message: string })[];
  workarea: WorkareaType;
};

const nullState: StoreState = {
  title: "Untitled",
  data: uninitializedData(),
  at: "",
  kouhiSet: null,
  errors: [],
  workarea: null,
};

const store = create<StoreState>()(() => nullState);

const setImmer = (fn: (draft: StoreState) => void) =>
  store.setState(produce(fn));

export const useDenshiEditorStore = store;
export default store;

const freeTextCode = "0X0XXXXXXXXX0000";

export async function init(data: PrescInfoData) {
  const kouhiSet = KouhiSet.fromPrescInfoData(data);
  const at = DateWrapper.fromOnshiDate(data.処方箋交付年月日).asSqlDate();
  store.setState({ data, at, kouhiSet, errors: [], workarea: null });
  // await applyDrugNameConv(at);
  // applyFreeTextUsageCode();
}

function applyFreeTextUsageCode() {
  let needsUpdate = false;
  const state = store.getState();
  for (const group of state.data.RP剤情報グループ) {
    if (group.用法レコード.用法コード === "" && group.用法レコード.用法名称 !== "") {
      needsUpdate = true;
      break;
    }
  }
  if (needsUpdate) {
    setImmer((state) => {
      for (const group of state.data.RP剤情報グループ) {
        if (group.用法レコード.用法コード === "" && group.用法レコード.用法名称 !== "") {
          group.用法レコード.用法コード = freeTextCode;
        }
      }
    });
  }
}

export async function resolveGroupsByConvMap(groups: RP剤情報[], at: string): Promise<boolean> {
  let drugConvMap: Record<string, string> = {};
  let usageConvMap: Record<string, string> = {};
  try {
    const [drugData, usageData] = await Promise.all([
      getConfig("drug-name-conv") as Promise<Record<string, string> | null>,
      getConfig("drug-usage-conv") as Promise<Record<string, string> | null>,
    ]);
    drugConvMap = drugData ?? {};
    usageConvMap = usageData ?? {};
  } catch {
    return false;
  }

  let modified = false;
  for (const group of groups) {
    // Apply drug name conv
    for (const drug of group.薬品情報グループ) {
      if (drug.薬品レコード.薬品コード !== "") continue;
      const name = drug.薬品レコード.薬品名称;
      const convName = drugConvMap[name];
      if (!convName) continue;

      try {
        let masters;
        if (convName.startsWith("【般】")) {
          masters = await listIyakuhinMasterByIppanmei(convName, at);
        } else {
          masters = await searchIyakuhinMaster(convName, at);
        }
        const master = masters.find(m => m.name === convName || m.ippanmei === convName);
        if (master) {
          if (convName.startsWith("【般】") || convName === master.ippanmei) {
            drug.薬品レコード.薬品コード種別 = "一般名コード";
            drug.薬品レコード.薬品コード = master.ippanmeicode;
            drug.薬品レコード.薬品名称 = master.ippanmei;
          } else {
            drug.薬品レコード.薬品コード種別 = "レセプト電算処理システム用コード";
            drug.薬品レコード.薬品コード = master.iyakuhincode.toString();
            drug.薬品レコード.薬品名称 = master.name;
          }
          if (!drug.薬品レコード.単位名) {
            drug.薬品レコード.単位名 = master.unit;
          }
          modified = true;
        }
      } catch {
        // skip on error
      }
    }
    // Apply usage conv
    if (group.用法レコード.用法コード === "" && group.用法レコード.用法名称 !== "") {
      const usageName = group.用法レコード.用法名称;
      const convUsageName = usageConvMap[usageName];
      if (convUsageName) {
        try {
          const usageMasters = await selectUsageMasterByUsageName(convUsageName);
          const usageMaster = usageMasters.find(m => m.usage_name === convUsageName);
          if (usageMaster) {
            group.用法レコード.用法コード = usageMaster.usage_code;
            group.用法レコード.用法名称 = usageMaster.usage_name;
            modified = true;
            continue;
          }
        } catch {
          // skip on error
        }
      }
      // Fallback: set free text code
      group.用法レコード.用法コード = freeTextCode;
      modified = true;
    }
  }
  return modified;
}

async function applyDrugNameConv(at: string) {
  const state = store.getState();
  const groups = state.data.RP剤情報グループ;
  const modified = await resolveGroupsByConvMap(groups, at);
  if (modified) {
    setImmer((state) => {
      state.data.RP剤情報グループ = [...groups];
    });
  }
}

export function setTitle(title: string) {
  store.setState({ title });
}

export function setWorkarea(what: WorkareaType) {
  store.setState({ workarea: what });
}

export function addDrug(groupIndex: number, drug: 薬品情報) {
  setImmer((state) => {
    state.data.RP剤情報グループ[groupIndex].薬品情報グループ.push(drug);
  });
}

export function updateDrug(groupIndex: number, drugIndex: number, drug: 薬品情報) {
  setImmer((state) => {
    state.data.RP剤情報グループ[groupIndex].薬品情報グループ[drugIndex] = drug;
  });
}

export function addGroup(group: RP剤情報) {
  setImmer((state) => {
    state.data.RP剤情報グループ.push(group);
  });
}

export function updateGroup(groupIndex: number, group: RP剤情報) {
  setImmer((state) => {
    state.data.RP剤情報グループ[groupIndex] = group;
  });
}

export function deleteGroup(groupIndex: number) {
  setImmer((state) => {
    state.data.RP剤情報グループ.splice(groupIndex, 1);
  });
}

export function setGroups(groups: RP剤情報[]) {
  setImmer((state) => {
    state.data.RP剤情報グループ = groups;
  });
}

export function setValidUpto(value: string | undefined) {
  setImmer((state) => {
    state.data.使用期限年月日 = value;
  });
}

export function setBikou(value: 備考レコード[] | undefined) {
  setImmer((state) => {
    state.data.備考レコード = value;
  });
}

export function addBikou(value: string) {
  setImmer((state) => {
    const recs = state.data.備考レコード ?? [];
    if (recs.some((r) => r.備考 === value)) return;
    state.data.備考レコード = [...recs, { 備考: value }];
  });
}

export function addIppouka() {
  setImmer((state) => {
    const recs = state.data.備考レコード ?? [];
    if (recs.some((r) => r.備考 === "一包化")) return;
    state.data.備考レコード = [...recs, { 備考: "一包化" }];
  });
}

export function setClinicalInfo(value: 提供診療情報レコード[] | undefined) {
  setImmer((state) => {
    if (!state.data.提供情報レコード) {
      state.data.提供情報レコード = {};
    }
    state.data.提供情報レコード.提供診療情報レコード = value;
  });
}

export function setDrugsInGroup(groupIndex: number, drugs: 薬品情報[]) {
  setImmer((state) => {
    state.data.RP剤情報グループ[groupIndex].薬品情報グループ = drugs;
  });
}

export function setExamInfo(value: 検査値データ等レコード[] | undefined) {
  setImmer((state) => {
    if (!state.data.提供情報レコード) {
      state.data.提供情報レコード = {};
    }
    state.data.提供情報レコード.検査値データ等レコード = value;
  });
}

export function appendGroups(groups: RP剤情報[]) {
  setImmer((state) => {
    state.data.RP剤情報グループ.push(...groups);
  });
}
