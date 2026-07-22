import { jest, describe, it, expect, beforeEach } from "@jest/globals";
import type { PrescInfoData, RP剤情報, 薬品情報, 薬品レコード, 剤形レコード, 用法レコード } from "./presc-info";

const getIyakuhinMasterMock = jest.fn<(...args: any[]) => Promise<any>>();
const getKizaiMasterMock = jest.fn<(...args: any[]) => Promise<any>>();
const getUsageMasterMock = jest.fn<(...args: any[]) => Promise<any>>();
const listIyakuhinMasterByIppanmeicodeMock =
  jest.fn<(...args: any[]) => Promise<any>>();
const selectUsageMasterByUsageNameMock =
  jest.fn<(...args: any[]) => Promise<any>>();

jest.unstable_mockModule("../api", () => ({
  getIyakuhinMaster: getIyakuhinMasterMock,
  getKizaiMaster: getKizaiMasterMock,
  getUsageMaster: getUsageMasterMock,
  listIyakuhinMasterByIppanmeicode: listIyakuhinMasterByIppanmeicodeMock,
  selectUsageMasterByUsageName: selectUsageMasterByUsageNameMock,
}));

const { validatePrescInfoForSaving } = await import("./validate-denshi-shohou");

const AT = "2024-01-01";

const DEFAULT_USAGE_NAME = "１日３回毎食後";
const DEFAULT_DRUG_NAME = "テスト薬品";
const DEFAULT_UNIT = "錠";
const DEFAULT_KIZAI_NAME = "テスト材料";
const DEFAULT_KIZAI_UNIT = "個";

function make薬品レコード(overrides?: Partial<薬品レコード>): 薬品レコード {
  return {
    情報区分: "医薬品",
    薬品コード種別: "レセプト電算処理システム用コード",
    薬品コード: "1234567",
    薬品名称: DEFAULT_DRUG_NAME,
    分量: "3",
    力価フラグ: "薬価単位",
    単位名: DEFAULT_UNIT,
    ...overrides,
  };
}

function make薬品情報(overrides?: Partial<薬品レコード>): 薬品情報 {
  return { 薬品レコード: make薬品レコード(overrides) };
}

function makeRP剤情報(overrides?: {
  剤形?: Partial<剤形レコード>;
  用法?: Partial<用法レコード>;
  薬品?: 薬品情報[];
}): RP剤情報 {
  return {
    剤形レコード: { 剤形区分: "内服", 調剤数量: 7, ...overrides?.剤形 },
    用法レコード: { 用法コード: "1012345", 用法名称: DEFAULT_USAGE_NAME, ...overrides?.用法 },
    薬品情報グループ: overrides?.薬品 ?? [make薬品情報()],
  };
}

function makeValidPrescInfoData(groups: RP剤情報[]): PrescInfoData {
  return {
    医療機関コード種別: "医科",
    医療機関コード: "1234567",
    医療機関都道府県コード: "13",
    医療機関名称: "テスト医院",
    医療機関所在地: "東京都",
    医療機関電話番号: "03-1234-5678",
    医師漢字氏名: "テスト　太郎",
    患者漢字氏名: "患者　花子",
    患者カナ氏名: "ｶﾝｼﾞｬ ﾊﾅｺ",
    患者性別: "女",
    患者生年月日: "19900101",
    保険者番号: "12345678",
    被保険者証番号: "001",
    被保険者被扶養者: "被扶養者",
    処方箋交付年月日: "20240101",
    RP剤情報グループ: groups,
  } as PrescInfoData;
}

beforeEach(() => {
  getIyakuhinMasterMock.mockReset();
  getKizaiMasterMock.mockReset();
  getUsageMasterMock.mockReset();
  listIyakuhinMasterByIppanmeicodeMock.mockReset();
  selectUsageMasterByUsageNameMock.mockReset();
  getUsageMasterMock.mockResolvedValue({ usage_name: DEFAULT_USAGE_NAME });
  getIyakuhinMasterMock.mockResolvedValue({ name: DEFAULT_DRUG_NAME, unit: DEFAULT_UNIT });
  getKizaiMasterMock.mockResolvedValue({ name: DEFAULT_KIZAI_NAME, unit: DEFAULT_KIZAI_UNIT });
  selectUsageMasterByUsageNameMock.mockResolvedValue([]);
});

describe("validatePrescInfoForSaving", () => {
  it("should pass with valid data", async () => {
    const data = makeValidPrescInfoData([makeRP剤情報()]);
    await expect(validatePrescInfoForSaving(data, AT)).resolves.toBeUndefined();
  });

  it("should pass with multiple RP groups", async () => {
    const data = makeValidPrescInfoData([makeRP剤情報(), makeRP剤情報()]);
    await expect(validatePrescInfoForSaving(data, AT)).resolves.toBeUndefined();
  });

  it("should pass with multiple drugs in a group", async () => {
    const data = makeValidPrescInfoData([
      makeRP剤情報({ 薬品: [make薬品情報(), make薬品情報()] }),
    ]);
    await expect(validatePrescInfoForSaving(data, AT)).resolves.toBeUndefined();
  });

  it("should pass with empty RP groups array", async () => {
    const data = makeValidPrescInfoData([]);
    await expect(validatePrescInfoForSaving(data, AT)).resolves.toBeUndefined();
  });

  // group-level (validateRP剤情報ExceptDrugs) errors — thrown WITHOUT RP{n} prefix

  it("should throw when 用法コード is empty", async () => {
    const data = makeValidPrescInfoData([makeRP剤情報({ 用法: { 用法コード: "" } })]);
    await expect(validatePrescInfoForSaving(data, AT)).rejects.toThrow(
      "用法コードが設定されていません。",
    );
  });

  it("should throw when 用法名称 is empty", async () => {
    const data = makeValidPrescInfoData([makeRP剤情報({ 用法: { 用法名称: "" } })]);
    await expect(validatePrescInfoForSaving(data, AT)).rejects.toThrow(
      "用法名称が設定されていません。",
    );
  });

  it("should throw when 用法名称 does not match master", async () => {
    getUsageMasterMock.mockResolvedValueOnce({ usage_name: "別の用法" });
    const data = makeValidPrescInfoData([makeRP剤情報()]);
    await expect(validatePrescInfoForSaving(data, AT)).rejects.toThrow(
      "用法名称がマスターと一致しません。",
    );
  });

  it("should pass when 用法コード is the free-text code (master not consulted)", async () => {
    getUsageMasterMock.mockRejectedValue(new Error("should not be called"));
    const data = makeValidPrescInfoData([
      makeRP剤情報({ 用法: { 用法コード: "0X0XXXXXXXXX0000", 用法名称: "自由記載の用法" } }),
    ]);
    await expect(validatePrescInfoForSaving(data, AT)).resolves.toBeUndefined();
  });

  it("should throw when getUsageMaster fails", async () => {
    getUsageMasterMock.mockRejectedValueOnce(new Error("network down"));
    const data = makeValidPrescInfoData([makeRP剤情報()]);
    await expect(validatePrescInfoForSaving(data, AT)).rejects.toThrow(
      /getUsageMaster failed/,
    );
  });

  it("should throw when 調剤数量 is zero", async () => {
    const data = makeValidPrescInfoData([makeRP剤情報({ 剤形: { 調剤数量: 0 } })]);
    await expect(validatePrescInfoForSaving(data, AT)).rejects.toThrow(
      "調剤数量が正の数値でありません。",
    );
  });

  it("should throw when 調剤数量 is negative", async () => {
    const data = makeValidPrescInfoData([makeRP剤情報({ 剤形: { 調剤数量: -1 } })]);
    await expect(validatePrescInfoForSaving(data, AT)).rejects.toThrow(
      "調剤数量が正の数値でありません。",
    );
  });

  it("should throw when 調剤数量 is not 1 for 医療材料", async () => {
    const data = makeValidPrescInfoData([
      makeRP剤情報({
        剤形: { 剤形区分: "医療材料", 調剤数量: 3 },
        薬品: [make薬品情報({ 情報区分: "医療材料", 薬品名称: DEFAULT_KIZAI_NAME, 単位名: DEFAULT_KIZAI_UNIT })],
      }),
    ]);
    await expect(validatePrescInfoForSaving(data, AT)).rejects.toThrow(
      "調剤数量が 1 でありません。医療材料: 3",
    );
  });

  it("should throw when 剤形区分 is 不明 and 剤形名称 is undefined", async () => {
    const data = makeValidPrescInfoData([
      makeRP剤情報({ 剤形: { 剤形区分: "不明", 調剤数量: 1 } }),
    ]);
    await expect(validatePrescInfoForSaving(data, AT)).rejects.toThrow(
      "剤形区分が不明の場合、剤形名称が必要です。",
    );
  });

  // drug-level (validate薬品情報) errors — thrown WITH "RP{n}: " prefix

  it("should throw when 薬品名称 is empty", async () => {
    const data = makeValidPrescInfoData([
      makeRP剤情報({ 薬品: [make薬品情報({ 薬品名称: "" })] }),
    ]);
    await expect(validatePrescInfoForSaving(data, AT)).rejects.toThrow(
      "RP1: 薬品名称が空白です。",
    );
  });

  it("should throw when 分量 is empty", async () => {
    const data = makeValidPrescInfoData([
      makeRP剤情報({ 薬品: [make薬品情報({ 分量: "" })] }),
    ]);
    await expect(validatePrescInfoForSaving(data, AT)).rejects.toThrow(
      "RP1: 分量が空白です。",
    );
  });

  it("should throw when 分量 is not a number", async () => {
    const data = makeValidPrescInfoData([
      makeRP剤情報({ 薬品: [make薬品情報({ 分量: "abc" })] }),
    ]);
    await expect(validatePrescInfoForSaving(data, AT)).rejects.toThrow(
      "RP1: 分量が正の数値でありません。",
    );
  });

  it("should throw when 分量 is zero", async () => {
    const data = makeValidPrescInfoData([
      makeRP剤情報({ 薬品: [make薬品情報({ 分量: "0" })] }),
    ]);
    await expect(validatePrescInfoForSaving(data, AT)).rejects.toThrow(
      "RP1: 分量が正の数値でありません。",
    );
  });

  it("should throw when 分量 is negative", async () => {
    const data = makeValidPrescInfoData([
      makeRP剤情報({ 薬品: [make薬品情報({ 分量: "-1" })] }),
    ]);
    await expect(validatePrescInfoForSaving(data, AT)).rejects.toThrow(
      "RP1: 分量が正の数値でありません。",
    );
  });

  it("should throw when 単位名 does not match the iyakuhin master", async () => {
    getIyakuhinMasterMock.mockResolvedValueOnce({ name: DEFAULT_DRUG_NAME, unit: "錠" });
    const data = makeValidPrescInfoData([
      makeRP剤情報({ 薬品: [make薬品情報({ 単位名: "粒" })] }),
    ]);
    await expect(validatePrescInfoForSaving(data, AT)).rejects.toThrow(
      "RP1: 単位名がマスターと一致しません。",
    );
  });

  it("should throw when 薬品名称 does not match the iyakuhin master", async () => {
    getIyakuhinMasterMock.mockResolvedValueOnce({ name: "別の薬品", unit: DEFAULT_UNIT });
    const data = makeValidPrescInfoData([makeRP剤情報()]);
    await expect(validatePrescInfoForSaving(data, AT)).rejects.toThrow(
      "RP1: 薬品名称がマスターと一致しません。",
    );
  });

  it("should throw when getIyakuhinMaster fails", async () => {
    getIyakuhinMasterMock.mockRejectedValueOnce(new Error("not found"));
    const data = makeValidPrescInfoData([makeRP剤情報()]);
    await expect(validatePrescInfoForSaving(data, AT)).rejects.toThrow(
      /RP1: getIyakuhinMaster failed/,
    );
  });

  it("should report correct RP number for a drug-level error in the second group", async () => {
    const data = makeValidPrescInfoData([
      makeRP剤情報(),
      makeRP剤情報({ 薬品: [make薬品情報({ 薬品名称: "" })] }),
    ]);
    await expect(validatePrescInfoForSaving(data, AT)).rejects.toThrow(
      "RP2: 薬品名称が空白です。",
    );
  });

  it("should validate the first failing drug in a group", async () => {
    const data = makeValidPrescInfoData([
      makeRP剤情報({
        薬品: [
          make薬品情報(),
          make薬品情報({ 薬品名称: "" }),
        ],
      }),
    ]);
    await expect(validatePrescInfoForSaving(data, AT)).rejects.toThrow(
      "RP1: 薬品名称が空白です。",
    );
  });

  // 剤形区分 × 情報区分 consistency (drug-level)

  it("should throw when 剤形区分 is 医療材料 but 情報区分 is not 医療材料", async () => {
    const data = makeValidPrescInfoData([
      makeRP剤情報({
        剤形: { 剤形区分: "医療材料", 調剤数量: 1 },
        薬品: [make薬品情報({ 情報区分: "医薬品" })],
      }),
    ]);
    await expect(validatePrescInfoForSaving(data, AT)).rejects.toThrow(
      "RP1: 剤形区分と情報区分が不適合です。",
    );
  });

  it("should pass when 剤形区分 is 医療材料 and all 情報区分 are 医療材料", async () => {
    const data = makeValidPrescInfoData([
      makeRP剤情報({
        剤形: { 剤形区分: "医療材料", 調剤数量: 1 },
        薬品: [
          make薬品情報({ 情報区分: "医療材料", 薬品名称: DEFAULT_KIZAI_NAME, 単位名: DEFAULT_KIZAI_UNIT }),
          make薬品情報({ 情報区分: "医療材料", 薬品名称: DEFAULT_KIZAI_NAME, 単位名: DEFAULT_KIZAI_UNIT }),
        ],
      }),
    ]);
    await expect(validatePrescInfoForSaving(data, AT)).resolves.toBeUndefined();
  });

  it("should throw for second drug when 剤形区分 is 医療材料 and second 情報区分 is 医薬品", async () => {
    const data = makeValidPrescInfoData([
      makeRP剤情報({
        剤形: { 剤形区分: "医療材料", 調剤数量: 1 },
        薬品: [
          make薬品情報({ 情報区分: "医療材料", 薬品名称: DEFAULT_KIZAI_NAME, 単位名: DEFAULT_KIZAI_UNIT }),
          make薬品情報({ 情報区分: "医薬品", 薬品名称: "薬品B" }),
        ],
      }),
    ]);
    await expect(validatePrescInfoForSaving(data, AT)).rejects.toThrow(
      "RP1: 剤形区分と情報区分が不適合です。",
    );
  });

  it("should throw when 剤形区分 is not 医療材料 but 情報区分 is 医療材料", async () => {
    const data = makeValidPrescInfoData([
      makeRP剤情報({
        剤形: { 剤形区分: "内服" },
        薬品: [make薬品情報({ 情報区分: "医療材料" })],
      }),
    ]);
    await expect(validatePrescInfoForSaving(data, AT)).rejects.toThrow(
      "RP1: 剤形区分と情報区分が不適合です。",
    );
  });

  it("should pass when 剤形区分 is not 医療材料 and all 情報区分 are not 医療材料", async () => {
    const data = makeValidPrescInfoData([
      makeRP剤情報({
        剤形: { 剤形区分: "内服" },
        薬品: [make薬品情報({ 情報区分: "医薬品" })],
      }),
    ]);
    await expect(validatePrescInfoForSaving(data, AT)).resolves.toBeUndefined();
  });
});
