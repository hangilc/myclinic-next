import { dictGet, getPatient } from "@/lib/api";
import type { Shahokokuho } from "@/lib/models/shahokokuho";
import type { Koukikourei } from "@/lib/models/koukikourei";
import { toHankaku } from "@/lib/zenkaku";

// ---- pad ----

function pad(n: number | string, width: number, c: string = "0"): string {
  let s = typeof n === "string" ? n : n.toString();
  while (s.length < width) {
    s = c + s;
  }
  return s;
}

// ---- query ----

export interface OnshiKakuninQuery {
  hokensha: string;
  hihokensha: string;
  birthdate: string;
  confirmationDate: string;
  kigou: string | undefined;
  edaban: string | undefined;
  limitAppConsFlag: string;
  idToken?: string;
}

function isShahokokuho(hoken: Shahokokuho | Koukikourei): hoken is Shahokokuho {
  return "shahokokuhoId" in hoken;
}

function queryFromHoken(
  hoken: Shahokokuho | Koukikourei,
  birthdate: string,
  confirmationDate: string,
): OnshiKakuninQuery {
  const base = {
    birthdate: birthdate.replaceAll("-", ""),
    confirmationDate: confirmationDate.replaceAll("-", ""),
    kigou: undefined as string | undefined,
    edaban: undefined as string | undefined,
    limitAppConsFlag: "1",
  };
  if (isShahokokuho(hoken)) {
    return {
      ...base,
      hokensha: pad(hoken.hokenshaBangou, 8, "0"),
      hihokensha: hoken.hihokenshaBangou.toString(),
      kigou: hoken.hihokenshaKigou || undefined,
      edaban: hoken.edaban || undefined,
    };
  } else {
    return {
      ...base,
      hokensha: pad(hoken.hokenshaBangou, 8, "0"),
      hihokensha: hoken.hihokenshaBangou,
    };
  }
}

// ---- onshi result types (simplified from onshi-result package) ----

export interface OnshiResultRaw {
  XmlMsg: {
    MessageHeader: {
      SegmentOfResult: string;
      ErrorCode?: string;
      ErrorMessage?: string;
      [key: string]: unknown;
    };
    MessageBody: {
      ProcessingResultStatus?: string;
      ProcessingResultMessage?: string;
      QualificationValidity?: string;
      ResultList?: Array<{
        ResultOfQualificationConfirmation: ResultItemRaw;
      }>;
      [key: string]: unknown;
    };
  };
}

export interface ResultItemRaw {
  InsuredCardClassification?: string;
  InsurerNumber?: string;
  InsurerName?: string;
  InsuredCardSymbol?: string;
  InsuredIdentificationNumber?: string;
  InsuredBranchNumber?: string;
  PersonalFamilyClassification?: string;
  InsuredPartialContributionRatio?: string;
  InsuredName?: string;
  Name?: string;
  NameOfOther?: string;
  NameKana?: string;
  NameOfOtherKana?: string;
  Sex1?: string;
  Sex2?: string;
  Birthdate?: string;
  PostNumber?: string;
  Address?: string;
  InsuredCertificateIssuanceDate?: string;
  InsuredCardValidDate?: string;
  InsuredCardExpirationDate?: string;
  PreschoolClassification?: string;
  ReasonOfLoss?: string;
  ElderlyRecipientCertificateInfo?: {
    ElderlyRecipientCertificateDate?: string;
    ElderlyRecipientValidStartDate?: string;
    ElderlyRecipientValidEndDate?: string;
    ElderlyRecipientContributionRatio?: string;
  };
  LimitApplicationCertificateRelatedConsFlg?: string;
  LimitApplicationCertificateRelatedConsTime?: string;
  LimitApplicationCertificateRelatedInfo?: {
    LimitApplicationCertificateClassification?: string;
    LimitApplicationCertificateClassificationFlag?: string;
    LimitApplicationCertificateDate?: string;
    LimitApplicationCertificateValidStartDate?: string;
    LimitApplicationCertificateValidEndDate?: string;
    LimitApplicationCertificateLongTermDate?: string;
  };
  [key: string]: unknown;
}

const SegmentOfResult: Record<string, string> = {
  "1": "正常終了",
  "2": "処理中",
  "9": "異常終了",
};

const ProcessingResultStatus: Record<string, string> = {
  "1": "正常終了",
  "2": "異常終了",
  "3": "処理中",
};

const QualificationValidity: Record<string, string> = {
  "1": "有効",
  "2": "無効",
  "3": "無効（届出していないため資格が確認できません）",
  "4": "該当資格なし",
};

const PersonalFamilyClassification: Record<string, string> = {
  "1": "本人",
  "2": "家族",
};

export interface OnshiResult {
  raw: OnshiResultRaw;
  isValid: boolean;
  errorMessage: string;
  resultItem: ParsedResultItem | undefined;
}

export interface ParsedResultItem {
  insuredCardClassification: string | undefined;
  insurerNumber: string | undefined;
  insurerName: string | undefined;
  insuredCardSymbol: string | undefined;
  insuredIdentificationNumber: string | undefined;
  insuredBranchNumber: string | undefined;
  personalFamilyClassification: string | undefined;
  honninStore: number | undefined;
  insuredName: string | undefined;
  name: string | undefined;
  nameOfOther: string | undefined;
  nameKana: string | undefined;
  nameOfOtherKana: string | undefined;
  sex: string | undefined;
  sex2: string | undefined;
  birthdate: string | undefined;
  postNumber: string | undefined;
  address: string | undefined;
  insuredCertificateIssuanceDate: string | undefined;
  insuredCardValidDate: string | undefined;
  insuredCardExpirationDate: string | undefined;
  insuredPartialContributionRatio: number | undefined;
  koukikoureiFutanWari: number | undefined;
  elderlyFutanWari: number | undefined;
  elderlyRecipientCertificateDate: string | undefined;
  elderlyRecipientValidStartDate: string | undefined;
  elderlyRecipientValidEndDate: string | undefined;
  preschoolClassification: string | undefined;
  reasonOfLoss: string | undefined;
  limitAppConsFlg: string | undefined;
  limitAppConsTime: string | undefined;
  gendogaku: {
    classification: string | undefined;
    classificationFlag: string | undefined;
    date: string | undefined;
    validStartDate: string | undefined;
    validEndDate: string | undefined;
    longTermDate: string | undefined;
  } | undefined;
}

function parseOnshiResult(raw: OnshiResultRaw): OnshiResult {
  const header = raw.XmlMsg.MessageHeader;
  const body = raw.XmlMsg.MessageBody;

  const segResult = SegmentOfResult[header.SegmentOfResult] ?? header.SegmentOfResult;
  const procStatus = body.ProcessingResultStatus
    ? ProcessingResultStatus[body.ProcessingResultStatus] ?? body.ProcessingResultStatus
    : undefined;
  const qualValidity = body.QualificationValidity
    ? QualificationValidity[body.QualificationValidity] ?? body.QualificationValidity
    : undefined;

  const resultList = body.ResultList ?? [];
  const isValid =
    segResult === "正常終了" &&
    procStatus === "正常終了" &&
    qualValidity === "有効" &&
    resultList.length === 1;

  let errorMessage = "";
  if (!isValid) {
    const msgs: string[] = [];
    if (segResult !== "正常終了") msgs.push(segResult);
    if (header.ErrorMessage) msgs.push(header.ErrorMessage);
    if (header.ErrorCode) msgs.push(`(${header.ErrorCode})`);
    if (body.ProcessingResultMessage) msgs.push(body.ProcessingResultMessage);
    if (procStatus && procStatus !== "正常終了" && !body.ProcessingResultMessage) msgs.push(procStatus);
    if (qualValidity && qualValidity !== "有効") msgs.push(qualValidity);
    if (msgs.length === 0) msgs.push(JSON.stringify(raw, null, 2));
    errorMessage = msgs.join(" ");
  }

  let resultItem: ParsedResultItem | undefined;
  if (resultList.length === 1) {
    const ri = resultList[0].ResultOfQualificationConfirmation;
    const partialRatio = ri.InsuredPartialContributionRatio
      ? parseInt(ri.InsuredPartialContributionRatio)
      : undefined;
    const elderlyInfo = ri.ElderlyRecipientCertificateInfo;
    const elderlyRatio = elderlyInfo?.ElderlyRecipientContributionRatio
      ? parseInt(elderlyInfo.ElderlyRecipientContributionRatio)
      : undefined;
    const pfClass = ri.PersonalFamilyClassification
      ? PersonalFamilyClassification[ri.PersonalFamilyClassification] ?? ri.PersonalFamilyClassification
      : undefined;
    const sexMap: Record<string, string> = { "1": "男", "2": "女", "3": "未設定" };
    const cardClassMap: Record<string, string> = {
      "1": "被保険者証", "2": "被保険者証（未届）", "3": "資格確認書",
    };
    const preSchoolMap: Record<string, string> = {
      "1": "未就学", "2": "未就学でない",
    };
    const limitConsMap: Record<string, string> = {
      "1": "同意する", "2": "同意しない", "3": "同意なし",
    };
    const gendoRaw = ri.LimitApplicationCertificateRelatedInfo;

    resultItem = {
      insuredCardClassification: ri.InsuredCardClassification
        ? cardClassMap[ri.InsuredCardClassification] ?? ri.InsuredCardClassification
        : undefined,
      insurerNumber: ri.InsurerNumber,
      insurerName: ri.InsurerName,
      insuredCardSymbol: ri.InsuredCardSymbol,
      insuredIdentificationNumber: ri.InsuredIdentificationNumber,
      insuredBranchNumber: ri.InsuredBranchNumber,
      personalFamilyClassification: pfClass,
      honninStore: pfClass === "本人" ? 1 : pfClass === "家族" ? 0 : undefined,
      insuredName: ri.InsuredName,
      name: ri.Name,
      nameOfOther: ri.NameOfOther,
      nameKana: ri.NameKana,
      nameOfOtherKana: ri.NameOfOtherKana,
      sex: ri.Sex1 ? sexMap[ri.Sex1] ?? ri.Sex1 : undefined,
      sex2: ri.Sex2 ? sexMap[ri.Sex2] ?? ri.Sex2 : undefined,
      birthdate: ri.Birthdate,
      postNumber: ri.PostNumber,
      address: ri.Address,
      insuredCertificateIssuanceDate: ri.InsuredCertificateIssuanceDate,
      insuredCardValidDate: ri.InsuredCardValidDate,
      insuredCardExpirationDate: ri.InsuredCardExpirationDate,
      insuredPartialContributionRatio: partialRatio,
      koukikoureiFutanWari: partialRatio !== undefined ? partialRatio / 10 : undefined,
      elderlyFutanWari: elderlyRatio !== undefined ? elderlyRatio / 10 : undefined,
      elderlyRecipientCertificateDate: elderlyInfo?.ElderlyRecipientCertificateDate,
      elderlyRecipientValidStartDate: elderlyInfo?.ElderlyRecipientValidStartDate,
      elderlyRecipientValidEndDate: elderlyInfo?.ElderlyRecipientValidEndDate,
      preschoolClassification: ri.PreschoolClassification
        ? preSchoolMap[ri.PreschoolClassification] ?? ri.PreschoolClassification
        : undefined,
      reasonOfLoss: ri.ReasonOfLoss,
      limitAppConsFlg: ri.LimitApplicationCertificateRelatedConsFlg
        ? limitConsMap[ri.LimitApplicationCertificateRelatedConsFlg] ?? ri.LimitApplicationCertificateRelatedConsFlg
        : undefined,
      limitAppConsTime: ri.LimitApplicationCertificateRelatedConsTime,
      gendogaku: gendoRaw ? {
        classification: gendoRaw.LimitApplicationCertificateClassification,
        classificationFlag: gendoRaw.LimitApplicationCertificateClassificationFlag,
        date: gendoRaw.LimitApplicationCertificateDate,
        validStartDate: gendoRaw.LimitApplicationCertificateValidStartDate,
        validEndDate: gendoRaw.LimitApplicationCertificateValidEndDate,
        longTermDate: gendoRaw.LimitApplicationCertificateLongTermDate,
      } : undefined,
    };
  }

  return { raw, isValid, errorMessage, resultItem };
}

// ---- login + confirm ----

async function onshiLogin(server: string, secret: string, timeout: number = 10): Promise<string> {
  const controller = new AbortController();
  const timerId = setTimeout(() => controller.abort(), timeout * 1000);
  const response = await fetch(server + "/login", {
    method: "GET",
    headers: { "X-ONSHI-VIEW-SECRET": secret },
    signal: controller.signal,
  });
  clearTimeout(timerId);
  const result = await response.json();
  return result.result?.idToken ?? "";
}

export async function onshiKakunin(
  query: OnshiKakuninQuery,
  timeout: number = 10,
): Promise<OnshiResult> {
  const server = await dictGet("onshi-server");
  const secret = await dictGet("onshi-secret");
  const paddedQuery = { ...query, hokensha: pad(query.hokensha, 8, "0") };
  const controller = new AbortController();
  const timerId = setTimeout(() => controller.abort(), timeout * 1000);
  await onshiLogin(server, secret, timeout);
  const response = await fetch(server + "/onshi/kakunin", {
    method: "POST",
    headers: {
      "X-ONSHI-VIEW-SECRET": secret,
      "Content-Type": "application/json",
    },
    body: JSON.stringify(paddedQuery),
    signal: controller.signal,
  });
  clearTimeout(timerId);
  const raw: OnshiResultRaw = await response.json();
  return parseOnshiResult(raw);
}

// ---- consistency check ----

function stripLeadingZero(s: string): string {
  return s.replace(/^[0０]+/, "");
}

export function checkShahokokuhoConsistency(
  ri: ParsedResultItem,
  hoken: Shahokokuho,
): string[] {
  const errors: string[] = [];
  const hokenshaBangou = parseInt(ri.insurerNumber || "0");
  if (hoken.hokenshaBangou !== hokenshaBangou) {
    errors.push(`保険者番号が一致しません。保険：${hoken.hokenshaBangou}、資格確認：${hokenshaBangou}`);
  }
  const kigou = ri.insuredCardSymbol ?? "";
  if (toHankaku(hoken.hihokenshaKigou) !== toHankaku(kigou)) {
    errors.push(`被保険者記号が一致しません。保険：${hoken.hihokenshaKigou}、資格確認：${kigou}`);
  }
  const bangou = ri.insuredIdentificationNumber || "";
  if (toHankaku(stripLeadingZero(hoken.hihokenshaBangou)) !== toHankaku(stripLeadingZero(bangou))) {
    errors.push(`被保険者番号が一致しません。保険：${hoken.hihokenshaBangou}、資格確認：${bangou}`);
  }
  const edaban = ri.insuredBranchNumber || "";
  if (hoken.edaban !== edaban) {
    errors.push(`枝番が一致しません。保険：${hoken.edaban}、資格確認：${edaban}`);
  }
  const kourei = ri.elderlyFutanWari ?? 0;
  if (hoken.koureiStore !== kourei) {
    const cvt = (v: number) => v === 0 ? "高齢受給なし" : `高齢${v}割`;
    errors.push(`高齢受給が一致しません。保険：${cvt(hoken.koureiStore)}、資格確認：${cvt(kourei)}`);
  }
  if (ri.personalFamilyClassification != undefined) {
    const isHonnin = ri.personalFamilyClassification === "本人";
    if (isHonnin && hoken.honninStore === 0) {
      errors.push(`本人・家族が一致しません。保険：家族、資格確認：本人`);
    } else if (!isHonnin && hoken.honninStore !== 0) {
      errors.push(`本人・家族が一致しません。保険：本人、資格確認：家族`);
    }
  }
  return errors;
}

export function checkKoukikoureiConsistency(
  ri: ParsedResultItem,
  hoken: Koukikourei,
): string[] {
  const errors: string[] = [];
  const hokenshaBangou = ri.insurerNumber ?? "";
  if (stripLeadingZero(hoken.hokenshaBangou) !== stripLeadingZero(hokenshaBangou)) {
    errors.push(`保険者番号が一致しません。保険：${hoken.hokenshaBangou}、資格確認：${hokenshaBangou}`);
  }
  const bangou = ri.insuredIdentificationNumber ?? "";
  if (stripLeadingZero(hoken.hihokenshaBangou) !== stripLeadingZero(bangou)) {
    errors.push(`被保険者番号が一致しません。保険：${hoken.hihokenshaBangou}、資格確認：${bangou}`);
  }
  const futanWari = ri.koukikoureiFutanWari ?? 0;
  if (futanWari > 0 && hoken.futanWari !== futanWari) {
    errors.push(`後期高齢負担割が一致しません。保険：${hoken.futanWari}割、資格確認：${futanWari}割`);
  }
  return errors;
}

// ---- high-level confirm ----

export type OnshiConfirmResult =
  | { ok: true; result: OnshiResult }
  | { ok: false; error: "inconsistent"; messages: string[]; result: OnshiResult }
  | { ok: false; error: "not-confirmed"; message: string };

export async function onshiConfirmHoken(
  hoken: Shahokokuho | Koukikourei,
  confirmationDate: string,
): Promise<OnshiConfirmResult> {
  const patient = await getPatient(
    isShahokokuho(hoken) ? hoken.patientId : hoken.patientId,
  );
  const query = queryFromHoken(hoken, patient.birthday, confirmationDate);
  const result = await onshiKakunin(query);
  if (result.isValid && result.resultItem) {
    const ri = result.resultItem;
    const inconsistencies = isShahokokuho(hoken)
      ? checkShahokokuhoConsistency(ri, hoken)
      : checkKoukikoureiConsistency(ri, hoken);
    if (inconsistencies.length === 0) {
      return { ok: true, result };
    } else {
      return { ok: false, error: "inconsistent", messages: inconsistencies, result };
    }
  } else {
    return { ok: false, error: "not-confirmed", message: result.errorMessage };
  }
}

export function parseStoredOnshi(kakunin: string): OnshiResult {
  try {
    const parsed = JSON.parse(kakunin);
    // Handle both direct OnshiResultRaw and wrapped formats
    const raw: OnshiResultRaw = parsed.XmlMsg ? parsed : parsed.orig ?? parsed;
    return parseOnshiResult(raw);
  } catch {
    return { raw: {} as OnshiResultRaw, isValid: false, errorMessage: "解析失敗", resultItem: undefined };
  }
}
