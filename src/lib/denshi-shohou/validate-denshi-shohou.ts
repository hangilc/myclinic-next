import {
  getIyakuhinMaster,
  getKizaiMaster,
  getUsageMaster,
  listIyakuhinMasterByIppanmeicode,
} from "../api";
import { DateWrapper } from "../date-wrapper";
import { 剤形区分, 情報区分 } from "./denshi-shohou";
import {
  PrescInfoData,
  PrescInfoWrapper,
  RP剤情報,
  不均等レコード,
  剤形レコード,
  用法レコード,
  用法補足レコード,
  薬品情報,
} from "./presc-info";
import {
  validateGroups,
  validateRP剤情報ExceptDrugs,
  validate薬品情報,
  validate備考必須,
} from "@/components/denshi-shohou-editor/edit-drug/store-lib/errors";

export async function validatePrescInfoForSaving(
  data: PrescInfoData,
  at: string,
): Promise<void> {
  for (let i = 0; i < data.RP剤情報グループ.length; i++) {
    const group = data.RP剤情報グループ[i];
    const result = await validateRP剤情報ExceptDrugs(group);
    if (!result.ok) {
      throw new Error(result.errors[0].message);
    }
    for (let j = 0; j < group.薬品情報グループ.length; j++) {
      const drug = group.薬品情報グループ[j];
      const result = await validate薬品情報(drug, group, at);
      if (!result.ok) {
        throw new Error(`RP${i + 1}: ${result.errors[0].message}`);
      }
    }
  }
  const bikouErrs = validate備考必須(data);
  if (bikouErrs.length > 0) {
    throw new Error(bikouErrs.join("\n"));
  }
}

// export async function validatePrescInfoForSaving_Orig(
//   data: PrescInfoData,
//   at: string,
// ): Promise<void> {
//   for (let i = 0; i < data.RP剤情報グループ.length; i++) {
//     const group = data.RP剤情報グループ[i];
//     if (group.剤形レコード.剤形区分 === "不明") {
//       throw new Error(`RP${i + 1}: 剤形区分が不明です。`);
//     }
//     if (group.用法レコード.用法名称 === "") {
//       throw new Error(`RP${i + 1}: 用法名称が空白です。`);
//     }
//     if (group.剤形レコード.調剤数量 <= 0) {
//       throw new Error(`RP${i + 1}: 調剤数量が正の数値でありません。`);
//     }
//     for (const drug of group.薬品情報グループ) {
//       const msg = checkForZaikeiInconsistency(
//         group.剤形レコード.剤形区分,
//         drug.薬品レコード.情報区分,
//       );
//       if (msg) {
//         throw new Error(`RP${i + 1}: ${msg}（${drug.薬品レコード.薬品名称}）`);
//       }
//     }
//     for (let j = 0; j < group.薬品情報グループ.length; j++) {
//       const drug = group.薬品情報グループ[j];
//       if (drug.薬品レコード.薬品名称 === "") {
//         throw new Error(`RP${i + 1}: 薬品名称が空白です。`);
//       }
//       const amount = Number(drug.薬品レコード.分量);
//       if (Number.isNaN(amount) || amount <= 0) {
//         throw new Error(
//           `RP${i + 1}: 分量が正の数値でありません。（${drug.薬品レコード.薬品名称}）`,
//         );
//       }
//       if (drug.薬品レコード.単位名 === "") {
//         const masterUnit = await getMasterUnit(drug, at);
//         if (masterUnit !== "") {
//           throw new Error(
//             `RP${i + 1}: 単位名が空白です。（${drug.薬品レコード.薬品名称}）`,
//           );
//         }
//       }
//     }
//   }
// }

async function getMasterUnit(
  drug: 薬品情報,
  at: string,
): Promise<string | undefined> {
  const r = drug.薬品レコード;
  try {
    if (r.情報区分 === "医薬品") {
      if (r.薬品コード種別 === "レセプト電算処理システム用コード") {
        const code = Number(r.薬品コード);
        if (!Number.isInteger(code)) return undefined;
        const m = await getIyakuhinMaster(code, at);
        return m?.unit;
      }
      if (r.薬品コード種別 === "一般名コード") {
        const ms = await listIyakuhinMasterByIppanmeicode(r.薬品コード, at);
        return ms[0]?.unit;
      }
      return undefined;
    }
    if (r.情報区分 === "医療材料") {
      const code = Number(r.薬品コード);
      if (!Number.isInteger(code)) return undefined;
      const m = await getKizaiMaster(code, at);
      return m?.unit;
    }
  } catch {
    return undefined;
  }
  return undefined;
}

export async function validatePrescInfoForRegistering(
  data: PrescInfoData,
): Promise<void> {
  // 処方箋交付年月日
  if (data.処方箋交付年月日 === "") {
    throw new Error("処方箋交付年月日が空白です。");
  }
  {
    const at = DateWrapper.fromOnshiDate(data.処方箋交付年月日).asSqlDate();
    const errs = await validateGroups(data.RP剤情報グループ, at);
    if( errs.length > 0 ){
      throw new Error(errs.join("\n"));
    }
  }
  // 医療機関情報
  if (data.医療機関コード === "") {
    throw new Error("医療機関コードが空白です。");
  }
  if (data.医療機関名称 === "") {
    throw new Error("医療機関名称が空白です。");
  }
  if (data.医療機関所在地 === "") {
    throw new Error("医療機関所在地が空白です。");
  }
  if (data.医療機関電話番号 === "") {
    throw new Error("医療機関電話番号が空白です。");
  }
  // 医師情報
  if (data.医師漢字氏名 === "") {
    throw new Error("医師漢字氏名が空白です。");
  }
  // 患者情報
  if (data.患者漢字氏名 === "") {
    throw new Error("患者漢字氏名が空白です。");
  }
  if (data.患者カナ氏名 === "") {
    throw new Error("患者カナ氏名が空白です。");
  }
  if (data.患者生年月日 === "") {
    throw new Error("患者生年月日が空白です。");
  }
  // 保険情報
  if (data.保険者番号 === "") {
    throw new Error("保険者番号が空白です。");
  }
  if (data.被保険者証番号 === "") {
    throw new Error("被保険者証番号が空白です。");
  }
  // 公費レコード
  if (data.第一公費レコード) {
    validate公費レコード(data.第一公費レコード, "第一");
  }
  if (data.第二公費レコード) {
    if (!data.第一公費レコード) {
      throw new Error(
        "第二公費レコードがありますが、第一公費レコードがありません。",
      );
    }
    validate公費レコード(data.第二公費レコード, "第二");
  }
  if (data.第三公費レコード) {
    if (!data.第二公費レコード) {
      throw new Error(
        "第三公費レコードがありますが、第二公費レコードがありません。",
      );
    }
    validate公費レコード(data.第三公費レコード, "第三");
  }
  // 引換番号（既に登録済みでないこと）
  if (data.引換番号) {
    throw new Error("既に登録されています（引換番号が設定されています）。");
  }
  // RP剤情報グループ
  if (data.RP剤情報グループ.length === 0) {
    throw new Error("処方が空です。");
  }
  const at = DateWrapper.fromOnshiDate(data.処方箋交付年月日).asSqlDate();
  {
    const errs = await validateGroups(data.RP剤情報グループ, at);
    errs.push(...validate備考必須(data));
    if( errs.length > 0 ){
      throw new Error(errs.join("\n"));
    }
  }
  // for (let i = 0; i < data.RP剤情報グループ.length; i++) {
  //   try {
  //     // await validateRP剤情報(data.RP剤情報グループ[i], at);
  //     await validateGroups([data.RP剤情報グループ[i]], at);
  //   } catch (e) {
  //     const msg = e instanceof Error ? e.message : String(e);
  //     throw new Error(`RP${i + 1}: ${msg}`);
  //   }
  // }
  // 負担区分の整合性
  validateKouhiFutanConsistency(data);
  // 麻薬施用レコード
  if (data.麻薬施用レコード) {
    validate麻薬施用レコード(data.麻薬施用レコード);
  }
}

function validate公費レコード(
  rec: { 公費負担者番号: string; 公費受給者番号?: string },
  label: string,
): void {
  if (rec.公費負担者番号 === "") {
    throw new Error(`${label}公費レコードの公費負担者番号が空白です。`);
  }
}

function validate麻薬施用レコード(rec: {
  麻薬施用者免許番号: string;
  麻薬施用患者住所: string;
  麻薬施用患者電話番号: string;
}): void {
  if (rec.麻薬施用者免許番号 === "") {
    throw new Error("麻薬施用者免許番号が空白です。");
  }
  if (rec.麻薬施用患者住所 === "") {
    throw new Error("麻薬施用患者住所が空白です。");
  }
  if (rec.麻薬施用患者電話番号 === "") {
    throw new Error("麻薬施用患者電話番号が空白です。");
  }
}

function validateKouhiFutanConsistency(data: PrescInfoData): void {
  const wrapper = new PrescInfoWrapper(data);
  const nkouhi = wrapper.kouhiCount();
  if (nkouhi === 0) return;
  for (let i = 0; i < data.RP剤情報グループ.length; i++) {
    const group = data.RP剤情報グループ[i];
    for (let j = 0; j < group.薬品情報グループ.length; j++) {
      const drug = group.薬品情報グループ[j];
      if (!drug.負担区分レコード) {
        throw new Error(
          `RP${i + 1}: 公費がありますが、${drug.薬品レコード.薬品名称}の負担区分レコードがありません。`,
        );
      }
    }
  }
}

export function checkForZaikeiInconsistency(
  zaikei: 剤形区分,
  joho: 情報区分,
): string | undefined {
  if (zaikei === "医療材料") {
    if (joho !== "医療材料") {
      return "剤形区分が医療材料の場合、情報区分は医療材料でなければなりません。";
    }
  } else {
    if (joho === "医療材料") {
      return "剤形区分が医療材料でない場合、情報区分は医療材料であってはなりません。";
    }
  }
  return undefined;
}

// export async function validateRP剤情報ExceptDrugs(
//   group: RP剤情報,
// ): Promise<void> {
//   // export interface RP剤情報 {
//   //   剤形レコード: 剤形レコード;
//   //   用法レコード: 用法レコード;
//   //   用法補足レコード?: 用法補足レコード[];
//   //   薬品情報グループ: 薬品情報[];
//   // }
//   validate剤形レコード(group.剤形レコード);
//   await validate用法レコード(group.用法レコード);
//   if (group.用法補足レコード !== undefined) {
//     group.用法補足レコード.forEach((rec, i) => {
//       validate用法補足レコード(rec, i + 1);
//     });
//   }
// }

async function validateRP剤情報(group: RP剤情報, at: string): Promise<void> {
  validateRP剤情報ExceptDrugs(group);
  for (const drug of group.薬品情報グループ) {
    await validate薬品情報(drug, group, at);
  }
}

function validate剤形レコード(rec: 剤形レコード): void {
  if (rec.剤形区分 === "不明" && rec.剤形名称 === undefined) {
    throw new Error("剤形区分が不明の場合、剤形名称が必要です。");
  }
  if (rec.調剤数量 <= 0) {
    throw new Error("調剤数量が正の数値でありません。");
  }
  if (!Number.isInteger(rec.調剤数量)) {
    throw new Error("調剤数量が整数でありません。");
  }
}

function validate用法補足レコード(rec: 用法補足レコード, index: number): void {
  if (rec.用法補足情報 === "") {
    throw new Error(`用法補足レコード(${index})の用法補足情報が空白です。`);
  }
}

async function validate用法レコード(rec: 用法レコード): Promise<void> {
  // export interface 用法レコード {
  //   用法コード: string;
  //   用法名称: string;
  //   用法１日回数?: number;
  // }
  if (rec.用法コード === "") {
    throw new Error("用法コードが設定されていません。");
  }
  if (rec.用法名称 === "") {
    throw new Error("用法名称が設定されていません。");
  }
  const freeTextCode = "0X0XXXXXXXXX0000";
  if (rec.用法コード !== freeTextCode) {
    const master = await getUsageMaster(rec.用法コード);
    if (master.usage_name !== rec.用法名称) {
      throw new Error("用法名称がマスターと一致しません。");
    }
  }
  if (rec.用法１日回数 !== undefined) {
    if (rec.用法１日回数 <= 0) {
      throw new Error("用法１日回数が正の数値でありません。");
    }
    if (!Number.isInteger(rec.用法１日回数)) {
      throw new Error("用法１日回数が整数でありません。");
    }
  }
}

type Result<T> =
  | { ok: true; value: T }
  | { ok: false; code: string; msg: string };

export async function validate薬品情報_DrugName(
  drug: 薬品情報,
  at: string,
): Promise<Result<void>> {
  if (drug.薬品レコード.薬品コード === "") {
    return {
      ok: false,
      code: "empty-yakuhincode",
      msg: "薬品コードが空白です。",
    };
  }
  if (drug.薬品レコード.薬品名称 === "") {
    return { ok: false, code: "empty-yakuhinmei", msg: "薬品名称が空白です。" };
  }
  if (drug.薬品レコード.情報区分 === "医薬品") {
    if (
      drug.薬品レコード.薬品コード種別 === "レセプト電算処理システム用コード"
    ) {
      const iyakuhincode = Number(drug.薬品レコード.薬品コード);
      if (isNaN(iyakuhincode) || !Number.isInteger(iyakuhincode)) {
        return {
          ok: false,
          code: "invalid-yakuhincode",
          msg: "薬品コードが数値でありません。",
        };
      }
      try {
        const master = await getIyakuhinMaster(iyakuhincode, at);
        if (master.name !== drug.薬品レコード.薬品名称) {
          return {
            ok: false,
            code: "yakuhinmei-mismatch",
            msg: "薬品名称がマスターと一致しません。",
          };
        }
        if (drug.薬品レコード.単位名 !== master.unit) {
          return {
            ok: false,
            code: "unit-mismatch",
            msg: "単位名がマスターと一致しません。",
          };
        }
      } catch (ex: any) {
        return {
          ok: false,
          code: "get-iyakuhin-master-failure",
          msg: ex.toString(),
        };
      }
    } else if (drug.薬品レコード.薬品コード種別 === "一般名コード") {
      try {
        const ms = await listIyakuhinMasterByIppanmeicode(
          drug.薬品レコード.薬品コード,
          at,
        );
        if (ms.length === 0) {
          return {
            ok: false,
            code: "master-not-found",
            msg: `医薬品マスターがみつかりません：${drug.薬品レコード.薬品コード}:${drug.薬品レコード.薬品名称}`,
          };
        }
        const m = ms[0];
        if (m.ippanmei !== drug.薬品レコード.薬品名称) {
          return {
            ok: false,
            code: "yakuhinmei-mismatch",
            msg: "薬品名称がマスターと一致しません。",
          };
        }
        if (drug.薬品レコード.単位名 !== m.unit) {
          return {
            ok: false,
            code: "tani-mismatch",
            msg: "単位名がマスターと一致しません。",
          };
        }
      } catch (ex: any) {
        return {
          ok: false,
          code: "list-iyakuhin-master-by-ippanmeicode-failure",
          msg: ex.toString(),
        };
      }
    } else {
      return {
        ok: false,
        code: "unsupported-yakuhincode-shubetsu",
        msg: `Unsupported 薬品コード種別: ${drug.薬品レコード.薬品コード種別}`,
      };
    }
  } else if (drug.薬品レコード.情報区分 === "医療材料") {
    const kizaicode = Number(drug.薬品レコード.薬品コード);
    if (isNaN(kizaicode) || !Number.isInteger(kizaicode)) {
      return {
        ok: false,
        code: "invalid-yakuhincode",
        msg: "薬品コードが数値でありません。",
      };
    }
    const master = await getKizaiMaster(kizaicode, at);
    if (master.name !== drug.薬品レコード.薬品名称) {
      return {
        ok: false,
        code: "yakuhinmei-mismatch",
        msg: "器材名称がマスターと一致しません。",
      };
    }
    if (master.unit !== "" && drug.薬品レコード.単位名 !== master.unit) {
      return {
        ok: false,
        code: "tani-mismatch",
        msg: "単位名がマスターと一致しません。",
      };
    }
  } else {
    return {
      ok: false,
      code: "unsupported-johou-kubun",
      msg: `Unsupported 情報区分: ${drug.薬品レコード.情報区分}`,
    };
  }
  return { ok: true, value: undefined };
}

export async function validate薬品情報_Orig(
  drug: 薬品情報,
  at: string,
): Promise<void> {
  // export interface 薬品情報 {
  //   薬品レコード: 薬品レコード;
  //   単位変換レコード?: string;
  //   不均等レコード?: 不均等レコード;
  //   負担区分レコード?: 負担区分レコード;
  //   薬品１回服用量レコード?: 薬品１回服用量レコード;
  //   薬品補足レコード?: 薬品補足レコード[];
  // }
  // export interface 薬品レコード {
  //   情報区分: 情報区分;
  //   薬品コード種別: 薬品コード種別;
  //   薬品コード: string;
  //   薬品名称: string;
  //   分量: string;
  //   力価フラグ: 力価フラグ;
  //   単位名: string;
  // }

  const drugNameResult = await validate薬品情報_DrugName(drug, at);
  if (!drugNameResult.ok) {
    throw new Error(drugNameResult.msg);
  }

  if (drug.単位変換レコード) {
    throw new Error("単位変換レコード is not supported");
  }

  if (drug.不均等レコード) {
    validate不均等レコード(drug.不均等レコード);
  }

  if (drug.薬品レコード.単位名 === "") {
    throw new Error("単位名が空白です。");
  }

  const amount = Number(drug.薬品レコード.分量);
  if (Number.isNaN(amount)) {
    throw new Error("分量が数値でありません。");
  }
  if (amount <= 0) {
    throw new Error("分量が正の数値でありません。");
  }
}

function validate不均等レコード(record: 不均等レコード): void {
  function validateAmount(value: string, label: string): void {
    if (value === "") {
      throw new Error(`${label}が空白です。`);
    }
    const n = Number(value);
    if (Number.isNaN(n)) {
      throw new Error(`${label}が数値でありません。`);
    }
    if (n <= 0) {
      throw new Error(`${label}が正の数値でありません。`);
    }
  }

  validateAmount(record.不均等１回目服用量, "不均等１回目服用量");
  validateAmount(record.不均等２回目服用量, "不均等２回目服用量");
  const optional: { value?: string; label: string }[] = [
    { value: record.不均等３回目服用量, label: "不均等３回目服用量" },
    { value: record.不均等４回目服用量, label: "不均等４回目服用量" },
    { value: record.不均等５回目服用量, label: "不均等５回目服用量" },
  ];
  let ended = false;
  for (const entry of optional) {
    if (entry.value !== undefined) {
      if (ended) {
        throw new Error(
          `${entry.label}が設定されていますが、前の服用量が未設定です。`,
        );
      }
      validateAmount(entry.value, entry.label);
    } else {
      ended = true;
    }
  }
}
