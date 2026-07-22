import {
  PrescInfoData,
  RP剤情報,
  用法レコード,
  用法補足レコード,
  薬品レコード,
  薬品情報,
} from "@/lib/denshi-shohou/presc-info";
import { IyakuhinMaster } from "@/lib/models/iyakuhin-master";
import {
  getIyakuhinMaster,
  getKizaiMaster,
  getUsageMaster,
  listIyakuhinMasterByIppanmeicode,
  selectUsageMasterByUsageName,
} from "@/lib/api";
import { KizaiMaster } from "@/lib/models/kizai-master";
import { fixUnitConv } from "../../lib/fix-unit-conv";
import { addDrug } from "../../denshi-editor-store";
import { toHankaku } from "@/lib/zenkaku";

export type FieldType =
  | "drugName" // 薬品名称 (empty code, name mismatch, etc.)
  | "johoKubun" // 情報区分 (inconsistency with 剤形区分)
  | "drugAmount" // 分量 (not a positive number)
  | "zaikeiKubun" // 剤形区分 (inconsistency with 情報区分)
  | "usage" // 用法 (empty code/name)
  | "times" // 調剤数量 (not a positive integer)
  | "uneven" // 不均等 (invalid amounts)
  | "drugSuppl" // 薬品補足
  | "usageSuppl" // 用法補足 (empty text)
  | "kouhi" // 負担区分
  | "other"; // other

export type ErrorField = FieldType;

interface Fix {
  message: string;
  proc: () => Promise<void>;
}

export type EditDrugError = {
  field: ErrorField;
  message: string;
  fixes: Fix[];
  // Show even while a brand-new drug is still being entered (bypasses the
  // "suppress until entry attempted" behavior in EditDrugForm).
  alwaysShow?: boolean;
};

function mkError(
  field: ErrorField,
  message: string,
  fixes: Fix[] = [],
  alwaysShow: boolean = false,
): EditDrugError {
  return { field, message, fixes, alwaysShow };
}

type Result<T> =
  | { ok: true; value: T }
  | { ok: false; errors: EditDrugError[] };

export interface FixLib {
  promptAndSetUnit?: () => Promise<void>;
  setAmount?: (amount: string) => Promise<void>;
  setUnit?: (unit: string) => Promise<void>;
  addDrugSuppl?: (suppl: string) => Promise<void>;
  setUsage?: (usage: 用法レコード) => Promise<void>;
  getOriginalDrugName?: () => Promise<string>;
  getDrugNameConvMap?: () => Promise<Record<string, string>>;
  getDrugUsageConvMap?: () => Promise<Record<string, string>>;
  searchDrugByName?: (name: string) => Promise<void>;
  getBikouList?: () => Promise<string[]>;
  addBikou?: (bikou: string) => Promise<void>;
  validate: () => Promise<void>;
}

// 薬品名称ごとに、処方箋の備考欄への記載が必須となる文言。
// 令和6年6月以降、栄養保持目的で投与する経腸栄養剤等は、処方箋及び
// 診療報酬明細書に投与理由の記載が必要（記載がない場合は保険給付外）。
export const 備考必須Map: Record<string, string> = {
  "エンシュア・Ｈ":
    "エンシュア・Ｈは、嚥下機能低下により経口食事摂取が困難なため、栄養保持目的で投与",
};

// Prescription-level check: for every drug requiring a 備考 entry, verify the
// prescription's 備考レコード contains the required text. Returns one message
// per missing (deduped by required text).
export function validate備考必須(data: PrescInfoData): string[] {
  const bikouSet = new Set((data.備考レコード ?? []).map((r) => r.備考));
  const seen = new Set<string>();
  const messages: string[] = [];
  for (const group of data.RP剤情報グループ) {
    for (const drug of group.薬品情報グループ) {
      const required = 備考必須Map[drug.薬品レコード.薬品名称];
      if (required === undefined) continue;
      if (bikouSet.has(required)) continue;
      if (seen.has(required)) continue;
      seen.add(required);
      messages.push(
        `${required}、と備考に記載が必要です。`,
      );
    }
  }
  return messages;
}

export async function validateGroups(
  groups: RP剤情報[],
  at: string,
): Promise<string[]> {
  const errors: string[] = [];
  groups.forEach(async (group, i) => {
    const result = await validateRP剤情報ExceptDrugs(group);
    if (!result.ok) {
      result.errors.forEach((err) => {
        errors.push(`RP${i + 1}: ${err.message}`);
      });
    }
    group.薬品情報グループ.forEach(async (drug) => {
      const result = await validate薬品情報(drug, group, at);
      if (!result.ok) {
        result.errors.forEach((err) => {
          errors.push(`RP${i + 1}: ${err.message}`);
        });
      }
    });
  });
  return errors;
}

export async function validateDrugInGroup(
  drug: 薬品情報,
  group: RP剤情報,
  at: string,
  fixLib: FixLib = { validate: async () => {} },
): Promise<Result<void>> {
  const errors: EditDrugError[] = [];
  let r = await validateRP剤情報ExceptDrugs(group, fixLib);
  if (!r.ok) {
    errors.push(...r.errors);
  }
  r = await validate薬品情報(drug, group, at, fixLib);
  if (!r.ok) {
    errors.push(...r.errors);
  }
  r = validateJohoZaikeiConsistency(group, drug);
  if (!r.ok) {
    errors.push(...r.errors);
  }
  r = await validate薬品備考必須(drug, fixLib);
  if (!r.ok) {
    errors.push(...r.errors);
  }
  if (errors.length > 0) {
    return { ok: false, errors };
  }
  return { ok: true, value: undefined };
}

// Editor-only check: when the drug requires a 処方理由 in 備考 and the editor
// exposes the prescription's 備考 (via fixLib.getBikouList), flag it as missing
// and offer an auto-fix. Callers without getBikouList (e.g. per-drug display,
// batch validation) skip this; prescription-level enforcement is handled by
// validate備考必須 at the save/register gates.
export async function validate薬品備考必須(
  drug: 薬品情報,
  fixLib: FixLib = { validate: async () => {} },
): Promise<Result<void>> {
  const required = 備考必須Map[drug.薬品レコード.薬品名称];
  if (required === undefined) return { ok: true, value: undefined };
  if (!fixLib.getBikouList) return { ok: true, value: undefined };
  const bikouList = await fixLib.getBikouList();
  if (bikouList.includes(required)) return { ok: true, value: undefined };
  const fixes: Fix[] = [];
  if (fixLib.addBikou) {
    const addBikou = fixLib.addBikou;
    fixes.push({
      message: `備考に「${required}」を追加`,
      proc: async () => {
        await addBikou(required);
        return fixLib.validate();
      },
    });
  }
  return {
    ok: false,
    errors: [
      mkError(
        "drugName",
        `${required}、と備考に記載が必要です。`,
        fixes,
        true,
      ),
    ],
  };
}

export async function validate薬品情報(
  drug: 薬品情報,
  group: RP剤情報,
  at: string,
  fixLib: FixLib = { validate: async () => {}},
): Promise<Result<void>> {
  const errors: EditDrugError[] = [];
  if (group.剤形レコード.剤形区分 === "不明") {
    errors.push(mkError("zaikeiKubun", "剤形区分が不明です。"));
  }
  if (group.剤形レコード.剤形区分 === "医療材料") {
    if (drug.薬品レコード.情報区分 !== "医療材料") {
      errors.push(mkError("zaikeiKubun", "剤形区分と情報区分が不適合です。"));
      errors.push(mkError("johoKubun", "剤形区分と情報区分が不適合です。"));
    }
  } else {
    if (drug.薬品レコード.情報区分 === "医療材料") {
      errors.push(mkError("zaikeiKubun", "剤形区分と情報区分が不適合です。"));
      errors.push(mkError("johoKubun", "剤形区分と情報区分が不適合です。"));
    }
  }
  if (drug.薬品レコード.薬品名称 === "") {
    errors.push(mkError("drugName", "薬品名称が空白です。"));
  }
  if (drug.薬品レコード.情報区分 === "医薬品") {
    const masterResult = await getIyakuhinMasterBy薬品レコード(
      drug.薬品レコード,
      at,
      fixLib
    );
    if (!masterResult.ok) {
      errors.push(...masterResult.errors);
    } else {
      const master = masterResult.value;
      if (
        drug.薬品レコード.薬品コード種別 === "レセプト電算処理システム用コード"
      ) {
        if (master.name !== drug.薬品レコード.薬品名称) {
          errors.push(
            mkError("drugName", "薬品名称がマスターと一致しません。"),
          );
        }
      } else if (drug.薬品レコード.薬品コード種別 === "一般名コード") {
        if (master.ippanmei !== drug.薬品レコード.薬品名称) {
          errors.push(
            mkError("drugName", "薬品名称が一般名マスターと一致しません。"),
          );
        }
      }
      if (drug.薬品レコード.単位名 !== master.unit) {
        const fixes: Fix[] = [];
        if (fixLib.promptAndSetUnit) {
          const promptAndSetUnit = fixLib.promptAndSetUnit;
          fixes.push({
            message: "単位名を入力",
            proc: async () => {
              await promptAndSetUnit();
              return fixLib.validate();
            },
          });
        }
        if (fixLib.setUnit) {
          const setUnit = fixLib.setUnit;
          fixes.push({
            message: `単位名を ${master.unit} に`,
            proc: async () => {
              await setUnit(master.unit);
              return fixLib.validate();
            },
          });
        }
        if (fixLib.getOriginalDrugName && fixLib.setAmount && fixLib.setUnit && fixLib.addDrugSuppl) {
          const setAmount = fixLib.setAmount;
          const setUnit = fixLib.setUnit;
          const addDrugSuppl = fixLib.addDrugSuppl;
          const conv = fixUnitConv(
            await fixLib.getOriginalDrugName(),
            drug.薬品レコード.分量,
            drug.薬品レコード.単位名,
            master.unit,
          );
          if( conv ){
            fixes.push({
              message: `${conv.newAmount}${master.unit} に変更`,
              proc: async () => {
                await setAmount(toHankaku(conv.newAmount));
                await setUnit(master.unit);
                for(const suppl of conv.suppls ){
                  await addDrugSuppl(suppl);
                }
                return fixLib.validate();
              }
            })
          }
        }
        errors.push(
          mkError("drugAmount", "単位名がマスターと一致しません。", fixes),
        );
      }
    }
  } else if (drug.薬品レコード.情報区分 === "医療材料") {
    const masterResult = await getKizaiMasterBy薬品情報(drug, at);
    if (!masterResult.ok) {
      errors.push(...masterResult.errors);
    } else {
      const master = masterResult.value;
      if (master.name !== drug.薬品レコード.薬品名称) {
        errors.push(mkError("drugName", "器材名称がマスターと一致しません。"));
      }
      if (master.unit !== "" && drug.薬品レコード.単位名 !== master.unit) {
        const fixes: Fix[] = [];
        if (fixLib.promptAndSetUnit) {
          const promptAndSetUnit = fixLib.promptAndSetUnit;
          fixes.push({
            message: "単位名を入力",
            proc: async () => {
              await promptAndSetUnit();
              return fixLib.validate();
            },
          });
        }
        if (fixLib.setUnit) {
          const setUnit = fixLib.setUnit;
          fixes.push({
            message: `単位名を ${master.unit} に`,
            proc: async () => {
              await setUnit(master.unit);
              return fixLib.validate();
            },
          });
        }
        errors.push(
          mkError("drugAmount", "単位名がマスターと一致しません。", fixes),
        );
      }
    }
  }
  // check 分量
  {
    const bunryou = drug.薬品レコード.分量;
    if (bunryou === "") {
      errors.push(mkError("drugAmount", "分量が空白です。"));
    } else {
      const n = Number(bunryou);
      if (isNaN(n) || n <= 0) {
        errors.push(mkError("drugAmount", "分量が正の数値でありません。"));
      }
    }
  }
  {
    const result = validate薬品補足排他(drug);
    if (!result.ok) errors.push(...result.errors);
  }
  if (errors.length > 0) {
    return { ok: false, errors };
  }
  return { ok: true, value: undefined };
}

export function validate薬品補足排他(drug: 薬品情報): Result<void> {
  const recs = drug.薬品補足レコード;
  if (recs == null) return { ok: true, value: undefined };
  const has変更不可 = recs.some((r) => r.薬品補足情報 === "後発品変更不可");
  const has患者希望 = recs.some((r) => r.薬品補足情報 === "先発医薬品患者希望");
  if (has変更不可 && has患者希望) {
    return {
      ok: false,
      errors: [
        mkError(
          "drugSuppl",
          "「後発品変更不可」と「先発医薬品患者希望」は同時に指定できません。",
        ),
      ],
    };
  }
  return { ok: true, value: undefined };
}

export async function validateRP剤情報ExceptDrugs(
  group: RP剤情報,
  fixLib: FixLib = { validate: async () => {} },
): Promise<Result<void>> {
  const errors: EditDrugError[] = [];
  // 剤形レコード
  if (
    group.剤形レコード.剤形区分 === "不明" &&
    group.剤形レコード.剤形名称 === undefined
  ) {
    errors.push(
      mkError("zaikeiKubun", "剤形区分が不明の場合、剤形名称が必要です。"),
    );
  }
  if (!Number.isInteger(group.剤形レコード.調剤数量)) {
    errors.push(mkError("times", "調剤数量が整数でありません。"));
  }
  if (group.剤形レコード.調剤数量 <= 0) {
    errors.push(mkError("times", "調剤数量が正の数値でありません。"));
  }
  if (
    !(
      group.剤形レコード.剤形区分 === "内服" ||
      group.剤形レコード.剤形区分 === "頓服"
    )
  ) {
    if (group.剤形レコード.調剤数量 !== 1) {
      errors.push(
        mkError(
          "times",
          `調剤数量が 1 でありません。${group.剤形レコード.剤形区分}: ${group.剤形レコード.調剤数量}`,
        ),
      );
    }
  }
  // 用法レコード
  if (group.用法レコード.用法コード === "") {
    const fixes: Fix[] = [];
    if( group.用法レコード.用法名称 !== "" && fixLib.setUsage ){
      const setUsage = fixLib.setUsage;
      fixes.push({
        message: "自由文章に",
        proc: async () => {
          const usage: 用法レコード = Object.assign({}, group.用法レコード, { 用法コード: freeTextCode });
          setUsage(usage);
          return fixLib.validate();
        }
      })
    }
    if( group.用法レコード.用法名称 !== "" && fixLib.getDrugUsageConvMap && fixLib.setUsage ){
      const setUsage = fixLib.setUsage;
      const convMap = await fixLib.getDrugUsageConvMap();
      const mappedName = convMap[group.用法レコード.用法名称];
      if( mappedName ){
        const masters = await selectUsageMasterByUsageName(mappedName);
        for( const master of masters ){
          fixes.push({
            message: `${master.usage_name} に設定`,
            proc: async () => {
              const usage: 用法レコード = Object.assign({}, group.用法レコード, {
                用法コード: master.usage_code,
                用法名称: master.usage_name,
              });
              await setUsage(usage);
              return fixLib.validate();
            }
          })
        }
      }
    }
    errors.push(mkError("usage", "用法コードが設定されていません。", fixes));
  }
  if (group.用法レコード.用法名称 === "") {
    errors.push(mkError("usage", "用法名称が設定されていません。"));
  }
  const freeTextCode = "0X0XXXXXXXXX0000";
  if (
    group.用法レコード.用法コード !== "" &&
    group.用法レコード.用法コード !== freeTextCode
  ) {
    try {
      const master = await getUsageMaster(group.用法レコード.用法コード);
      if (master.usage_name !== group.用法レコード.用法名称) {
        errors.push(mkError("usage", "用法名称がマスターと一致しません。"));
      }
    } catch (ex: any) {
      errors.push(mkError("usage", `getUsageMaster failed: ${ex.toString()}`));
    }
  }
  if (group.用法レコード.用法１日回数 !== undefined) {
    if (group.用法レコード.用法１日回数 <= 0) {
      errors.push(mkError("usage", "用法１日回数が正の数値でありません。"));
    }
    if (!Number.isInteger(group.用法レコード.用法１日回数)) {
      errors.push(mkError("usage", "用法１日回数が整数でありません。"));
    }
  }
  // 用法補足レコード
  if (group.用法補足レコード !== undefined) {
    group.用法補足レコード.forEach((rec: 用法補足レコード, i: number) => {
      if (rec.用法補足情報 === "") {
        errors.push(
          mkError(
            "usageSuppl",
            `用法補足レコード(${i + 1})の用法補足情報が空白です。`,
          ),
        );
      }
    });
  }
  if (errors.length > 0) {
    return { ok: false, errors };
  }
  return { ok: true, value: undefined };
}

function validateJohoZaikeiConsistency(
  group: RP剤情報,
  drug: 薬品情報,
): Result<void> {
  const johoKubun = drug.薬品レコード.情報区分;
  const zaikeiKubun = group.剤形レコード.剤形区分;
  const errors: EditDrugError[] = [];
  if (johoKubun === "医薬品") {
    if (zaikeiKubun === "医療材料") {
      errors.push(mkError("johoKubun", "医薬品/医療材料 不適合"));
      errors.push(mkError("zaikeiKubun", "医薬品/医療材料 不適合"));
    }
  } else if (johoKubun === "医療材料") {
    if (zaikeiKubun !== "医療材料") {
      errors.push(mkError("johoKubun", `医療材料/${zaikeiKubun} 不適合`));
      errors.push(mkError("zaikeiKubun", `医療材料/${zaikeiKubun} 不適合`));
    }
  }
  if (errors.length > 0) {
    return { ok: false, errors };
  }
  return { ok: true, value: undefined };
}

export async function getIyakuhinMasterBy薬品レコード(
  drug: 薬品レコード,
  at: string,
  fixLib: FixLib = { validate: async () => {} }
): Promise<Result<IyakuhinMaster>> {
  const errors: EditDrugError[] = [];

  function errorResult(): Result<any> {
    if (errors.length === 0) {
      console.error("cannot happen (empty errors)");
    }
    return {
      ok: false,
      errors,
    };
  }

  if (drug.薬品コード === "") {
    const fixes: Fix[] = [];
    if( fixLib.getDrugNameConvMap && fixLib.getOriginalDrugName && fixLib.searchDrugByName ){
      const searchDrugByName = fixLib.searchDrugByName;
      const map = await fixLib.getDrugNameConvMap();
      const name = map[await fixLib.getOriginalDrugName()];
      if( name ){
        fixes.push({
          message: `${name} で検索`,
          proc: async () => {
            await searchDrugByName(name);
            return fixLib.validate();
          }
        })
      }
    }
    errors.push(mkError("drugName", "薬品コードが空白です。", fixes));
    return errorResult();
  }

  if (drug.情報区分 !== "医薬品") {
    errors.push(
      mkError(
        "drugName",
        "(internal) 情報区分が医薬品でないのに、getIyakuhinMasterBy薬品情報がよばれました",
      ),
    );
    return errorResult();
  }
  if (drug.薬品コード種別 === "レセプト電算処理システム用コード") {
    const iyakuhincode = Number(drug.薬品コード);
    if (isNaN(iyakuhincode) || !Number.isInteger(iyakuhincode)) {
      errors.push(mkError("drugName", "薬品コードが数値でありません。"));
      return errorResult();
    }
    try {
      const master = await getIyakuhinMaster(iyakuhincode, at);
      return { ok: true, value: master };
    } catch (ex: any) {
      errors.push(
        mkError(
          "drugName",
          `getIyakuhinMaster failed for ${iyakuhincode}: ${ex.toString()}`,
        ),
      );
      return errorResult();
    }
  }
  if (drug.薬品コード種別 === "一般名コード") {
    try {
      const ms = await listIyakuhinMasterByIppanmeicode(drug.薬品コード, at);
      if (ms.length === 0) {
        errors.push(
          mkError(
            "drugName",
            `医薬品マスターがみつかりません：${drug.薬品コード}:${drug.薬品名称}`,
          ),
        );
        return errorResult();
      }
      return { ok: true, value: ms[0] };
    } catch (ex: any) {
      errors.push(
        mkError(
          "drugName",
          `listIyakuhinMasterByIppanmeicode failed for ${drug.薬品コード}: ${ex.toString()}`,
        ),
      );
      return errorResult();
    }
  }
  errors.push(
    mkError("drugName", `Unsupported 薬品コード種別: ${drug.薬品コード種別}`),
  );
  return errorResult();
}

async function getKizaiMasterBy薬品情報(
  drug: 薬品情報,
  at: string,
): Promise<Result<KizaiMaster>> {
  function errorResult(msg: string): Result<any> {
    return { ok: false, errors: [mkError("drugName", msg)] };
  }

  if (drug.薬品レコード.薬品コード === "") {
    return errorResult("器材コードが空白です。");
  }
  if (drug.薬品レコード.情報区分 !== "医療材料") {
    return errorResult(
      "(internal) 情報区分が医療材料でないのに、getKizaiMasterBy薬品情報がよばれました",
    );
  }
  if (drug.薬品レコード.薬品コード種別 !== "レセプト電算処理システム用コード") {
    return errorResult(
      "(internal) 器材の薬品コード種別がレセプト電算処理システム用コードでありません。",
    );
  }

  const kizaicode = Number(drug.薬品レコード.薬品コード);
  if (isNaN(kizaicode) || !Number.isInteger(kizaicode)) {
    return errorResult("器材コードが数値でありません。");
  }
  try {
    const master = await getKizaiMaster(kizaicode, at);
    return { ok: true, value: master };
  } catch (ex: any) {
    return errorResult(
      `getKizaiMaster failed for ${kizaicode}: ${ex.toString()}`,
    );
  }
}
