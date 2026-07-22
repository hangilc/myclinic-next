import { create } from "zustand";
import { produce } from "immer";
import {
  type RP剤情報,
  type 薬品情報,
  type 不均等レコード,
  type 薬品補足レコード,
  type 負担区分レコード,
  type 用法レコード,
  type 用法補足レコード,
  deepClone薬品情報,
} from "@/lib/denshi-shohou/presc-info";
import { createEmptyRP剤情報 } from "@/lib/denshi-shohou/presc-info-helper";
import { createEmpty薬品情報, serializeUneven } from "@/lib/denshi-helper";
import type { 剤形区分, 情報区分 } from "@/lib/denshi-shohou/denshi-shohou";
import type { SearchIyakuhinResult } from "@/lib/denshi-shohou-editor/drug-name-field-types";
import {
  createIyakuhinResultFromMaster,
  createIyakuhinResultFromIppanmei,
  createIyakuhinResultFromPrefab,
} from "@/lib/denshi-shohou-editor/drug-name-field-types";
import type { KizaiMaster } from "@/lib/models/kizai-master";
import type { UsageMaster } from "@/lib/models/usage-master";
import type { IyakuhinMaster } from "@/lib/models/iyakuhin-master";
import type { DrugPrefab } from "@/lib/drug-prefab";
import { searchDrugPrefab } from "@/lib/drug-prefab";
import {
  type EditDrugError,
  FieldType,
  FixLib,
  validateDrugInGroup,
} from "./store-lib/errors";
import { toHankaku } from "@/lib/zenkaku";
import {
  getConfig,
  setConfig,
  getIyakuhinMaster,
  listIyakuhinMasterByIppanmei,
  listIyakuhinMasterByIppanmeicode,
  searchIyakuhinMaster,
  searchKizaiMaster,
} from "@/lib/api";
import useDenshiEditorStore, {
  deleteGroup as denshiDeleteGroup,
  updateGroup as denshiUpdateGroup,
  setWorkarea as denshiSetWorkarea,
  addBikou as denshiAddBikou,
} from "../denshi-editor-store";

export type FutanValue = "true" | "false" | "undefined";

type StoreState = {
  group: RP剤情報;
  groupIndex: number;
  drug: 薬品情報;
  drugIndex: number;
  originalDrugName: string;
  originalDrugCode: string;
  drugNameConvMap: Record<string, string>;
  drugUsageConvMap: Record<string, string>;
  prefabMemo: string | null;
  errors: EditDrugError[];
  entryAttempted: boolean;
  newDrug: boolean;
  focus: null | FieldType;
  johoKubun: {
    isEditing: boolean;
    editValue: 情報区分;
  };
  drugName: {
    ippanmei: null | string;
    ippanmeicode: null | string;
    isEditing: boolean;
    editSearchText: string;
    editIyakuhinResults: SearchIyakuhinResult[];
    editKizaiResults: KizaiMaster[];
  };
  drugAmount: {
    isEditing: boolean;
    editInputText: string;
  };
  times: {
    isEditing: boolean;
    editInputText: string;
  };
  uneven: {
    isEditing: boolean;
    editInputText: string;
  };
  drugSuppl: {
    isEditing: boolean;
    editInputText: string;
    editIndex: number;
  };
  kouhi: {
    isEditing: boolean;
    editKouhi1Value: FutanValue;
    editKouhi2Value: FutanValue;
    editKouhi3Value: FutanValue;
    editKouhiSpecialValue: FutanValue;
  };
  zaikei: {
    isEditing: boolean;
    editValue: 剤形区分;
    editShowMore: boolean;
  };
  usage: {
    isEditing: boolean;
    editCodeMode: "master" | "free";
    editSearchText: string;
    editSearchResult: UsageMaster[];
    editPresetUsage: string[];
  };
  usageSuppl: {
    isEditing: boolean;
    editInputText: string;
    editIndex: number;
  };
};

const nullState: StoreState = {
  group: createEmptyRP剤情報(),
  groupIndex: -1,
  drug: createEmpty薬品情報(),
  drugIndex: -1,
  originalDrugName: "",
  originalDrugCode: "",
  drugNameConvMap: {},
  drugUsageConvMap: {},
  prefabMemo: null,
  errors: [],
  entryAttempted: false,
  newDrug: false,
  focus: null,
  johoKubun: {
    isEditing: false,
    editValue: "医薬品",
  },
  drugName: {
    ippanmei: null,
    ippanmeicode: null,
    isEditing: false,
    editSearchText: "",
    editIyakuhinResults: [],
    editKizaiResults: [],
  },
  drugAmount: {
    isEditing: false,
    editInputText: "",
  },
  times: {
    isEditing: false,
    editInputText: "",
  },
  uneven: {
    isEditing: false,
    editInputText: "",
  },
  drugSuppl: {
    isEditing: false,
    editInputText: "",
    editIndex: -1,
  },
  kouhi: {
    isEditing: false,
    editKouhi1Value: "undefined",
    editKouhi2Value: "undefined",
    editKouhi3Value: "undefined",
    editKouhiSpecialValue: "undefined",
  },
  zaikei: {
    isEditing: false,
    editValue: "内服",
    editShowMore: false,
  },
  usage: {
    isEditing: false,
    editCodeMode: "master",
    editSearchText: "",
    editSearchResult: [],
    editPresetUsage: [],
  },
  usageSuppl: {
    isEditing: false,
    editInputText: "",
    editIndex: -1,
  },
};

const store = create<StoreState>()(() => nullState);

const setImmer = (fn: (draft: StoreState) => void) =>
  store.setState(produce(fn));

export const useEditDrugStore = store;

export function clearFocus() {
  store.setState({ focus: null });
}

export function setEntryAttempted(value: boolean) {
  store.setState({ entryAttempted: value });
}

export function replaceFieldErrors(
  field: FieldType,
  newErrors: EditDrugError[],
) {
  setImmer((d) => {
    d.errors = [...d.errors.filter((e) => e.field !== field), ...newErrors];
  });
}

// ==========================================
// Initialization
// ==========================================

export async function init(
  group: RP剤情報,
  groupIndex: number,
  drugIndex: number,
  newDrug: boolean = false,
) {
  const drug =
    drugIndex >= 0 && drugIndex < group.薬品情報グループ.length
      ? group.薬品情報グループ[drugIndex]
      : createEmpty薬品情報();
  const originalDrugName = drug.薬品レコード.薬品名称;
  const originalDrugCode = drug.薬品レコード.薬品コード;
  let drugNameConvMap: Record<string, string> = {};
  try {
    const data = (await getConfig("drug-name-conv")) as Record<
      string,
      string
    > | null;
    drugNameConvMap = data ?? {};
  } catch {}
  let drugUsageConvMap: Record<string, string> = {};
  try {
    const data = (await getConfig("drug-usage-conv")) as Record<
      string,
      string
    > | null;
    drugUsageConvMap = data ?? {};
  } catch {}
  store.setState({
    ...nullState,
    group,
    groupIndex,
    drug,
    drugIndex,
    originalDrugName,
    originalDrugCode,
    drugNameConvMap,
    drugUsageConvMap,
    newDrug,
  });
  await initIppanmei();
  let state = store.getState();
  if (state.drug.薬品レコード.薬品コード === "") {
    startDrugNameEditing(false);
  }
  state = store.getState();
  if (state.drug.薬品レコード.分量 === "") {
    startDrugAmountEditing(false);
  }
  state = store.getState();
  if (state.group.用法レコード.用法名称 === "") {
    startUsageEditing(false);
  }
  state = store.getState();
  if (state.group.剤形レコード.調剤数量 <= 0) {
    startTimesEditing(false);
  }
  adjustFocus();
  await validate();
}

export async function initNew() {
  await init(createEmptyRP剤情報(), -1, -1, true);
}

// ==========================================
// focus
// ==========================================

export function adjustFocus() {
  let focus: null | FieldType = null;

  const st = store.getState();
  if (st.drugName.isEditing) {
    focus = "drugName";
  }
  if (focus == null && st.drugAmount.isEditing) {
    focus = "drugAmount";
  }
  if (focus == null && st.usage.isEditing) {
    focus = "usage";
  }
  if (focus == null && st.times.isEditing) {
    focus = "times";
  }
  store.setState({ focus });
}

// ==========================================
// Build Result
// ==========================================

export function buildResult(): RP剤情報 {
  const { group, drug, drugIndex } = store.getState();
  const drugs = [...group.薬品情報グループ];
  if (drugIndex >= 0 && drugIndex < drugs.length) {
    drugs[drugIndex] = drug;
  } else {
    drugs.push(drug);
  }
  return { ...group, 薬品情報グループ: drugs };
}

export function getDrugNameConvCandidate(): {
  src: string;
  dst: string;
} | null {
  const { originalDrugName, originalDrugCode, drug, drugNameConvMap } =
    store.getState();
  const currentName = drug.薬品レコード.薬品名称;
  if (
    originalDrugName !== "" &&
    originalDrugCode === "" &&
    currentName !== "" &&
    originalDrugName !== currentName &&
    !(originalDrugName in drugNameConvMap)
  ) {
    return { src: originalDrugName, dst: currentName };
  }
  return null;
}

export async function saveDrugNameConv(src: string, dst: string) {
  const { drugNameConvMap } = store.getState();
  const newMap = { ...drugNameConvMap, [src]: dst };
  await setConfig("drug-name-conv", newMap);
  store.setState({ drugNameConvMap: newMap });
}

// ==========================================
// Validation
// ==========================================

function createFixLib(): FixLib {
  return {
    promptAndSetUnit: async () => {
      const unit = prompt("単位名");
      if (unit !== null) {
        setUnit(unit);
      }
    },
    setAmount: async (amount: string) => {
      setAmount(amount);
    },
    setUnit: async (unit: string) => {
      setUnit(unit);
    },
    addDrugSuppl: async (suppl: string) => {
      addDrugSupplWithValue(suppl);
    },
    setUsage: async (usage: 用法レコード) => {
      setUsage(usage);
    },
    getOriginalDrugName: async () => {
      return store.getState().originalDrugName;
    },
    getDrugNameConvMap: async () => {
      return store.getState().drugNameConvMap;
    },
    getDrugUsageConvMap: async () => {
      return store.getState().drugUsageConvMap;
    },
    searchDrugByName: async (name: string) => {
      startDrugNameEditing();
      setDrugNameSearchText(name);
      await searchDrugName();
    },
    getBikouList: async () => {
      return (useDenshiEditorStore.getState().data.備考レコード ?? []).map(
        (r) => r.備考,
      );
    },
    addBikou: async (bikou: string) => {
      denshiAddBikou(bikou);
    },
    validate: async () => await validate(),
  };
}

export async function validate() {
  const { drug, group } = store.getState();
  const at = useDenshiEditorStore.getState().at;
  const errors: EditDrugError[] = [];
  const fixLib = createFixLib();
  let result = await validateDrugInGroup(drug, group, at, fixLib);
  if (!result.ok) errors.push(...result.errors);
  const cur = store.getState().errors;
  if (!(cur.length === 0 && errors.length === 0)) {
    store.setState({ errors });
  }
}

// ==========================================
// JohoKubun
// ==========================================

export function startJohoKubunEditing() {
  setImmer((d) => {
    d.focus = "johoKubun";
    d.johoKubun.isEditing = true;
    d.johoKubun.editValue = d.drug.薬品レコード.情報区分;
  });
}

export function endJohoKubunEditing() {
  setImmer((d) => {
    d.johoKubun.isEditing = false;
    d.focus = null;
  });
}

export function setJohoKubunEditValue(value: 情報区分) {
  setImmer((d) => {
    d.johoKubun.editValue = value;
  });
}

export function setJohoKubun(value: 情報区分) {
  setImmer((d) => {
    d.drug.薬品レコード.情報区分 = value;
  });
}

// ==========================================
// DrugName
// ==========================================

export function startDrugNameEditing(setFocus: boolean = true) {
  setImmer((d) => {
    if (setFocus) {
      d.focus = "drugName";
    }
    d.drugName.isEditing = true;
    d.drugName.editSearchText = d.drug.薬品レコード.薬品名称;
    d.drugName.editIyakuhinResults = [];
    d.drugName.editKizaiResults = [];
  });
}

export function endDrugNameEditing() {
  setImmer((d) => {
    d.drugName.isEditing = false;
    d.focus = null;
  });
}

export function setDrugNameSearchText(text: string) {
  setImmer((d) => {
    d.drugName.editSearchText = text;
  });
}

export function setByPrefab(prefab: DrugPrefab, master: IyakuhinMaster) {
  // Deep clone so we own the object — the prefab tree itself is frozen
  // (immer freezes whatever is read into a draft).
  const prefabDrug = deepClone薬品情報(prefab.presc.薬品情報グループ[0]);
  // Prefab data may contain zenkaku digits in 分量 (e.g. "５"); normalize
  // so downstream validation/parsing sees a hankaku numeric string.
  prefabDrug.薬品レコード.分量 = toHankaku(prefabDrug.薬品レコード.分量);
  const prefabZaikei = { ...prefab.presc.剤形レコード };
  const prevState = store.getState();
  const prevBunryou = prevState.drug.薬品レコード.分量;
  const prevChouzaiSuuryou = prevState.group.剤形レコード.調剤数量;
  if (prevBunryou !== "") {
    prefabDrug.薬品レコード.分量 = prevBunryou;
  }
  if (prevChouzaiSuuryou > 0) {
    prefabZaikei.調剤数量 = prevChouzaiSuuryou;
  }
  if (
    prefabZaikei.剤形区分 !== "内服" &&
    prefabZaikei.剤形区分 !== "頓服" &&
    prefabZaikei.調剤数量 <= 0
  ) {
    prefabZaikei.調剤数量 = 1;
  }
  setImmer((s) => {
    s.drug = prefabDrug;
    s.group.剤形レコード = prefabZaikei;
    s.group.用法レコード = prefab.presc.用法レコード;
    s.group.用法補足レコード = prefab.presc.用法補足レコード;
    s.drugName.ippanmei = master.ippanmei || null;
    s.drugName.ippanmeicode = master.ippanmeicode || null;
    s.prefabMemo = prefab.comment || null;
    s.drugAmount.isEditing = false;
    s.times.isEditing = false;
    s.usage.isEditing = false;
    s.usageSuppl.isEditing = false;
    s.drugSuppl.isEditing = false;
    s.uneven.isEditing = false;
    s.zaikei.isEditing = false;
    s.kouhi.isEditing = false;
    s.johoKubun.isEditing = false;
  });
}

export async function searchDrugName() {
  const state = store.getState();
  const t = state.drugName.editSearchText.trim();
  const at = useDenshiEditorStore.getState().at;
  if (t === "") {
    return;
  }
  const johoKubun = state.drug.薬品レコード.情報区分;
  if (johoKubun === "医薬品") {
    const combined: SearchIyakuhinResult[] = [];
    combined.push(...(await searchPrefab(t, at)));
    if (t.startsWith("【般】")) {
      combined.push(...(await searchIppanmeiResults(t, at)));
    } else {
      const results = await searchIyakuhinMaster(t, at);
      for (const m of results.filter((m) => m.senteiRyouyouKubun !== 2)) {
        combined.push(createIyakuhinResultFromMaster(m));
      }
    }
    setImmer((d) => {
      d.drugName.editIyakuhinResults = combined;
      d.drugName.editKizaiResults = [];
    });
  } else if (johoKubun === "医療材料") {
    const results = await searchKizaiMaster(t, at);
    setImmer((d) => {
      d.drugName.editIyakuhinResults = [];
      d.drugName.editKizaiResults = results;
    });
  }
}

export function setByIyakuhinMaster(master: IyakuhinMaster) {
  setImmer((d) => {
    d.drug.薬品レコード.薬品コード種別 = "レセプト電算処理システム用コード";
    d.drug.薬品レコード.薬品コード = master.iyakuhincode.toString();
    d.drug.薬品レコード.薬品名称 = master.name;
    if (!d.drug.薬品レコード.単位名) {
      d.drug.薬品レコード.単位名 = master.unit;
    }
    d.drugName.ippanmei = master.ippanmei || null;
    d.drugName.ippanmeicode = master.ippanmeicode || null;
    d.prefabMemo = null;
  });
}

export function setByIppanmei(master: IyakuhinMaster) {
  setImmer((d) => {
    d.drug.薬品レコード.薬品コード種別 = "一般名コード";
    d.drug.薬品レコード.薬品コード = master.ippanmeicode;
    d.drug.薬品レコード.薬品名称 = master.ippanmei;
    if (!d.drug.薬品レコード.単位名) {
      d.drug.薬品レコード.単位名 = master.unit;
    }
    d.drugName.ippanmei = master.ippanmei || null;
    d.drugName.ippanmeicode = master.ippanmeicode || null;
    d.prefabMemo = null;
  });
}

export function setByKizaiMaster(master: KizaiMaster) {
  setImmer((s) => {
    s.drug.薬品レコード.薬品コード種別 = "レセプト電算処理システム用コード";
    s.drug.薬品レコード.薬品コード = master.kizaicode.toString();
    s.drug.薬品レコード.薬品名称 = master.name;
    if (!s.drug.薬品レコード.単位名) {
      s.drug.薬品レコード.単位名 =
        master.unit ||
        (master.name.startsWith("万年筆型注入器用注射針") ? "本" : "");
    }
    s.prefabMemo = null;
  });
}

export function convertToIppanmei() {
  const state = store.getState();
  if (state.drugName.ippanmei && state.drugName.ippanmeicode) {
    const ippanmei = state.drugName.ippanmei;
    const ippanmeicode = state.drugName.ippanmeicode;
    setImmer((d) => {
      d.drug.薬品レコード.薬品コード種別 = "一般名コード";
      d.drug.薬品レコード.薬品名称 = ippanmei;
      d.drug.薬品レコード.薬品コード = ippanmeicode;
    });
  }
}

export function setGroupFromDrug(newGroup: RP剤情報) {
  setImmer((d) => {
    const drugs = d.group.薬品情報グループ;
    d.group = newGroup;
    d.group.薬品情報グループ = drugs;
  });
}

async function initIppanmei() {
  const state = store.getState();
  const rec = state.drug.薬品レコード;
  const at = useDenshiEditorStore.getState().at;
  if (rec.薬品コード種別 === "一般名コード") {
    setImmer((d) => {
      d.drugName.ippanmei = rec.薬品名称;
      d.drugName.ippanmeicode = rec.薬品コード;
    });
  } else if (
    rec.薬品コード種別 === "レセプト電算処理システム用コード" &&
    rec.薬品コード !== ""
  ) {
    try {
      const iyakuhincode = Number(rec.薬品コード);
      if (!isNaN(iyakuhincode) && iyakuhincode > 0) {
        const master = await getIyakuhinMaster(iyakuhincode, at);
        if (master.ippanmei && master.ippanmeicode) {
          setImmer((d) => {
            d.drugName.ippanmei = master.ippanmei;
            d.drugName.ippanmeicode = master.ippanmeicode;
          });
        }
      }
    } catch {
      // nop
    }
  }
}

async function searchPrefab(
  t: string,
  at: string,
): Promise<SearchIyakuhinResult[]> {
  const list: SearchIyakuhinResult[] = [];
  try {
    const prefabList = (await getConfig("drug-prefab-list")) as
      | DrugPrefab[]
      | null;
    if (prefabList && Array.isArray(prefabList)) {
      const matchedPrefabs = searchDrugPrefab(prefabList, t);
      for (const prefab of matchedPrefabs) {
        const drugRec = prefab.presc.薬品情報グループ[0].薬品レコード;
        try {
          let master: IyakuhinMaster | undefined;
          if (drugRec.薬品コード種別 === "一般名コード") {
            const masters = await listIyakuhinMasterByIppanmeicode(
              drugRec.薬品コード,
              at,
            );
            master = masters[0];
          } else {
            master = await getIyakuhinMaster(parseInt(drugRec.薬品コード), at);
          }
          if (master) {
            list.push(createIyakuhinResultFromPrefab(prefab, master));
          }
        } catch {
          // skip
        }
      }
    }
  } catch {
    // skip
  }
  return list;
}

async function searchIppanmeiResults(
  t: string,
  at: string,
): Promise<SearchIyakuhinResult[]> {
  const combined: SearchIyakuhinResult[] = [];
  const results = await listIyakuhinMasterByIppanmei(t, at);
  const filtered = results.filter((m) => m.senteiRyouyouKubun !== 2);
  if (filtered.length > 0) {
    combined.push(createIyakuhinResultFromIppanmei(filtered[0]));
    for (const m of filtered) {
      combined.push(createIyakuhinResultFromMaster(m));
    }
  }
  return combined;
}

// ==========================================
// DrugAmount
// ==========================================

export function startDrugAmountEditing(setFocus: boolean = true) {
  setImmer((d) => {
    if (setFocus) {
      d.focus = "drugAmount";
    }
    d.drugAmount.isEditing = true;
    d.drugAmount.editInputText = toHankaku(d.drug.薬品レコード.分量);
  });
}

export function endDrugAmountEditing() {
  setImmer((d) => {
    d.drugAmount.isEditing = false;
    d.focus = null;
  });
}

export function setDrugAmountEditText(text: string) {
  setImmer((d) => {
    d.drugAmount.editInputText = text;
  });
}

export function setAmount(amount: string) {
  setImmer((d) => {
    d.drug.薬品レコード.分量 = amount;
  });
}

export function setUnit(unit: string) {
  setImmer((d) => {
    d.drug.薬品レコード.単位名 = unit;
  });
}

// ==========================================
// Times
// ==========================================

export function startTimesEditing(setFocus: boolean = true) {
  setImmer((d) => {
    if (setFocus) {
      d.focus = "times";
    }
    d.times.isEditing = true;
    const v = d.group.剤形レコード.調剤数量;
    d.times.editInputText = v <= 0 ? "" : toHankaku(v.toString());
  });
}

export function endTimesEditing() {
  setImmer((d) => {
    d.times.isEditing = false;
    d.focus = null;
  });
}

export function setTimesEditText(text: string) {
  setImmer((d) => {
    d.times.editInputText = text;
  });
}

export function setTimes(value: number) {
  setImmer((d) => {
    d.group.剤形レコード.調剤数量 = value;
  });
}

// ==========================================
// Uneven
// ==========================================

export function startUnevenEditing() {
  setImmer((d) => {
    d.focus = "uneven";
    d.uneven.isEditing = true;
    d.uneven.editInputText = serializeUneven(d.drug.不均等レコード);
  });
}

export function endUnevenEditing() {
  setImmer((d) => {
    d.uneven.isEditing = false;
    d.focus = null;
  });
}

export function setUnevenEditText(text: string) {
  setImmer((d) => {
    d.uneven.editInputText = text;
  });
}

export function setUneven(value: 不均等レコード | undefined) {
  setImmer((d) => {
    d.drug.不均等レコード = value;
  });
}

export function addUneven() {
  setImmer((d) => {
    if (!d.drug.不均等レコード) {
      d.drug.不均等レコード = {
        不均等１回目服用量: "1",
        不均等２回目服用量: "2",
      };
    }
    d.uneven.isEditing = true;
    d.uneven.editInputText = serializeUneven(d.drug.不均等レコード);
    d.focus = "uneven";
  });
}

// ==========================================
// DrugSuppl
// ==========================================

export function startDrugSupplEditing(index: number) {
  setImmer((d) => {
    d.focus = "drugSuppl";
    d.drugSuppl.isEditing = true;
    d.drugSuppl.editIndex = index;
    const value = d.drug.薬品補足レコード;
    d.drugSuppl.editInputText =
      value && index >= 0 && index < value.length
        ? value[index].薬品補足情報
        : "";
  });
}

export function endDrugSupplEditing() {
  setImmer((d) => {
    d.drugSuppl.isEditing = false;
    d.focus = null;
  });
}

export function setDrugSupplEditIndex(index: number) {
  setImmer((d) => {
    d.focus = "drugSuppl";
    d.drugSuppl.editIndex = index;
    const value = d.drug.薬品補足レコード;
    d.drugSuppl.editInputText =
      value && index >= 0 && index < value.length
        ? value[index].薬品補足情報
        : "";
  });
}

export function setDrugSupplEditText(text: string) {
  setImmer((d) => {
    d.drugSuppl.editInputText = text;
  });
}

export function setDrugSuppl(value: 薬品補足レコード[] | undefined) {
  setImmer((d) => {
    d.drug.薬品補足レコード = value;
  });
}

export function addDrugSuppl() {
  setImmer((d) => {
    if (!d.drug.薬品補足レコード) {
      d.drug.薬品補足レコード = [];
    }
    d.drug.薬品補足レコード.push({ 薬品補足情報: "" });
    const newIndex = d.drug.薬品補足レコード.length - 1;
    d.drugSuppl.isEditing = true;
    d.drugSuppl.editIndex = newIndex;
    d.drugSuppl.editInputText = "";
    d.focus = "drugSuppl";
  });
}

export function addDrugSupplWithValue(value: string) {
  setImmer((d) => {
    if (!d.drug.薬品補足レコード) {
      d.drug.薬品補足レコード = [];
    }
    d.drug.薬品補足レコード.push({ 薬品補足情報: value });
  });
}

// ==========================================
// Kouhi
// ==========================================

function encodeFutanValue(orig: boolean | undefined): FutanValue {
  if (orig === undefined) return "undefined";
  return orig ? "true" : "false";
}

function decodeFutanValue(value: FutanValue): boolean | undefined {
  switch (value) {
    case "true":
      return true;
    case "false":
      return false;
    case "undefined":
      return undefined;
  }
}

export function startKouhiEditing() {
  setImmer((d) => {
    const value = d.drug.負担区分レコード;
    d.focus = "kouhi";
    d.kouhi.isEditing = true;
    d.kouhi.editKouhi1Value = encodeFutanValue(value?.第一公費負担区分);
    d.kouhi.editKouhi2Value = encodeFutanValue(value?.第二公費負担区分);
    d.kouhi.editKouhi3Value = encodeFutanValue(value?.第三公費負担区分);
    d.kouhi.editKouhiSpecialValue = encodeFutanValue(value?.特殊公費負担区分);
  });
}

export function endKouhiEditing() {
  setImmer((d) => {
    d.kouhi.isEditing = false;
    d.focus = null;
  });
}

export function setKouhiEditValue(
  field: "kouhi1" | "kouhi2" | "kouhi3" | "kouhiSpecial",
  value: FutanValue,
) {
  setImmer((d) => {
    switch (field) {
      case "kouhi1":
        d.kouhi.editKouhi1Value = value;
        break;
      case "kouhi2":
        d.kouhi.editKouhi2Value = value;
        break;
      case "kouhi3":
        d.kouhi.editKouhi3Value = value;
        break;
      case "kouhiSpecial":
        d.kouhi.editKouhiSpecialValue = value;
        break;
    }
  });
}

export function setKouhi(value: 負担区分レコード) {
  setImmer((d) => {
    d.drug.負担区分レコード = value;
  });
}

export function submitKouhi() {
  const s = store.getState().kouhi;
  setImmer((d) => {
    d.drug.負担区分レコード = {
      第一公費負担区分: decodeFutanValue(s.editKouhi1Value),
      第二公費負担区分: decodeFutanValue(s.editKouhi2Value),
      第三公費負担区分: decodeFutanValue(s.editKouhi3Value),
      特殊公費負担区分: decodeFutanValue(s.editKouhiSpecialValue),
    };
  });
}

// ==========================================
// ZaikeiKubun
// ==========================================

export function startZaikeiKubunEditing() {
  setImmer((d) => {
    d.focus = "zaikeiKubun";
    d.zaikei.isEditing = true;
    d.zaikei.editValue = d.group.剤形レコード.剤形区分;
    d.zaikei.editShowMore = false;
  });
}

export function endZaikeiKubunEditing() {
  setImmer((d) => {
    d.zaikei.isEditing = false;
    d.focus = null;
  });
}

export function setZaikeiKubunEditValue(value: 剤形区分) {
  setImmer((d) => {
    d.zaikei.editValue = value;
  });
}

export function setZaikeiKubunShowMore(value: boolean) {
  setImmer((d) => {
    d.zaikei.editShowMore = value;
  });
}

export function setZaikeiKubun(value: 剤形区分) {
  setImmer((d) => {
    d.group.剤形レコード.剤形区分 = value;
    if (value !== "内服" && value !== "頓服") {
      d.group.剤形レコード.調剤数量 = 1;
    }
  });
}

// ==========================================
// Usage
// ==========================================

export function startUsageEditing(setFocus: boolean = true) {
  setImmer((d) => {
    const freeTextCode = "0X0XXXXXXXXX0000";
    if (setFocus) {
      d.focus = "usage";
    }
    d.usage.isEditing = true;
    d.usage.editCodeMode =
      d.group.用法レコード.用法コード === freeTextCode ? "free" : "master";
    d.usage.editSearchText = d.group.用法レコード.用法名称;
    d.usage.editSearchResult = [];
  });
}

export function endUsageEditing() {
  setImmer((d) => {
    d.usage.isEditing = false;
    d.focus = null;
  });
}

export function setUsageCodeMode(mode: "master" | "free") {
  setImmer((d) => {
    d.usage.editCodeMode = mode;
  });
}

export function setUsageSearchText(text: string) {
  setImmer((d) => {
    d.usage.editSearchText = text;
  });
}

export function setUsageSearchResult(results: UsageMaster[]) {
  setImmer((d) => {
    d.usage.editSearchResult = results;
  });
}

export function setUsagePresetUsage(presets: string[]) {
  setImmer((d) => {
    d.usage.editPresetUsage = presets;
  });
}

export function setUsage(value: 用法レコード) {
  setImmer((d) => {
    d.group.用法レコード = value;
  });
}

// ==========================================
// UsageSuppl
// ==========================================

export function startUsageSupplEditing(index: number) {
  setImmer((d) => {
    d.focus = "usageSuppl";
    d.usageSuppl.isEditing = true;
    d.usageSuppl.editIndex = index;
    const value = d.group.用法補足レコード;
    d.usageSuppl.editInputText =
      value && index >= 0 && index < value.length
        ? value[index].用法補足情報
        : "";
  });
}

export function endUsageSupplEditing() {
  setImmer((d) => {
    d.usageSuppl.isEditing = false;
    d.focus = null;
  });
}

export function setUsageSupplEditIndex(index: number) {
  setImmer((d) => {
    d.focus = "usageSuppl";
    d.usageSuppl.editIndex = index;
    const value = d.group.用法補足レコード;
    d.usageSuppl.editInputText =
      value && index >= 0 && index < value.length
        ? value[index].用法補足情報
        : "";
  });
}

export function setUsageSupplEditText(text: string) {
  setImmer((d) => {
    d.usageSuppl.editInputText = text;
  });
}

export function setUsageSuppl(value: 用法補足レコード[] | undefined) {
  setImmer((d) => {
    d.group.用法補足レコード = value;
  });
}

export function addUsageSuppl(
  用法補足情報: string,
  startEditing: boolean = false,
) {
  setImmer((d) => {
    if (!d.group.用法補足レコード) {
      d.group.用法補足レコード = [];
    }
    d.group.用法補足レコード.push({ 用法補足情報 });
    if (startEditing) {
      const newIndex = d.group.用法補足レコード.length - 1;
      d.usageSuppl.isEditing = true;
      d.usageSuppl.editIndex = newIndex;
      d.usageSuppl.editInputText = 用法補足情報;
      d.focus = "usageSuppl";
    }
  });
}

// ==========================================
// Delete Drug
// ==========================================

export function deleteDrug() {
  const state = store.getState();
  const { group, groupIndex, drugIndex } = state;
  if (drugIndex >= 0 && drugIndex < group.薬品情報グループ.length) {
    const newDrugs = group.薬品情報グループ.filter((_, i) => i !== drugIndex);
    if (newDrugs.length === 0) {
      denshiDeleteGroup(groupIndex);
    } else {
      const newGroup = { ...group, 薬品情報グループ: newDrugs };
      denshiUpdateGroup(groupIndex, newGroup);
    }
    denshiSetWorkarea(null);
  }
}
