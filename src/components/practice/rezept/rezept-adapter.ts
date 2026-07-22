import type { Visit } from "@/lib/models/visit";
import type { VisitEx } from "@/lib/models/visit-ex";
import type { Shahokokuho } from "@/lib/models/shahokokuho";
import type { Koukikourei } from "@/lib/models/koukikourei";
import type { Kouhi } from "@/lib/models/kouhi";
import type { HokenInfo } from "@/lib/models/hoken-info";
import type { ShinryouEx } from "@/lib/models/shinryou-ex";
import type { ShinryouMaster } from "@/lib/models/shinryou-master";
import type { ConductEx } from "@/lib/models/conduct-ex";
import type { ConductShinryouEx } from "@/lib/models/conduct-shinryou-ex";
import type { ConductDrugEx } from "@/lib/models/conduct-drug-ex";
import type { ConductKizaiEx } from "@/lib/models/conduct-kizai-ex";
import type { Patient } from "@/lib/models/patient";
import type { DiseaseData } from "@/lib/models/disease-data";
import { PatientMemoWrapper } from "@/lib/wrappers/patient-memo-wrapper";
import { ShinryouMemoWrapper } from "@/lib/wrappers/shinryou-memo-wrapper";

import {
  getVisit,
  getVisitEx,
  getShahokokuho,
  getKoukikourei,
  getKouhi,
  listVisitByMonth,
  listVisitIdByPatientAndMonth,
  listDiseaseActiveAt,
  getDiseaseEx,
  resolveByoumeiMasterByName,
  findOnshi,
} from "@/lib/api";
import { parseStoredOnshi } from "@/lib/onshi/onshi-confirm";

import {
  is診療識別コードCode,
  is負担区分コードName,
  診療識別コード,
  負担区分コード,
  type ShotokuKubunCode,
  type 診療識別コードCode,
  type 負担区分コードCode,
} from "@/lib/rezept/codes";
import { isKoukikourei, resolve保険種別 } from "@/lib/rezept/helper";
import type {
  Hokensha,
  RezeptComment,
  RezeptConduct,
  RezeptConductDrug,
  RezeptConductKizai,
  RezeptConductShinryou,
  RezeptDisease,
  RezeptKouhi,
  RezeptPatient,
  RezeptShinryou,
  RezeptShoujouShouki,
  RezeptVisit,
} from "@/lib/rezept/rezept-types";
import type { RezeptUnit } from "@/lib/rezept/rezept-frame";
import {
  mkHokenHairyosochi,
  mkHokenPayer,
  type Payer,
  type PaymentSetting,
} from "@/lib/rezept/futan/calc";
import {
  KouhiRegistry,
  createPaymentSetting,
  getFutanWari,
  resolveShotokuKubun,
  type KouhiContext,
} from "@/lib/rezept-meisai";
import { conductKindToCode } from "@/lib/models/conduct-kind";
import { sqlDateToObject, lastDayOfMonth } from "@/lib/date-wrapper";

// ----- KouhiOrder -----

const KouhiOrder: number[] = [
  13, 14, 18, 29, 30, 10, 11, 20, 21, 15,
  16, 24, 22, 28, 17, 79, 19, 23, 52, 54,
  51, 38, 53, 66, 62, 25, 12,
];

const KouhiOrderMap: Record<number, number> = (() => {
  const map: Record<number, number> = {};
  KouhiOrder.forEach((k, i) => {
    map[k] = i + 1;
  });
  return map;
})();

// ----- helpers -----

function firstAndLastDayOf(sqlDate: string): [string, string] {
  const { year, month } = sqlDateToObject(sqlDate);
  const last = lastDayOfMonth(year, month);
  const mm = month.toString().padStart(2, "0");
  const firstStr = `${year}-${mm}-01`;
  const lastStr = `${year}-${mm}-${last.toString().padStart(2, "0")}`;
  return [firstStr, lastStr];
}

function parseKouhiMemo(kouhi: Kouhi): Record<string, unknown> {
  try {
    return kouhi.memo ? JSON.parse(kouhi.memo) : {};
  } catch {
    return {};
  }
}

function getPatientFullName(patient: Patient, sep: string = "　"): string {
  return `${patient.lastName}${sep}${patient.firstName}`;
}

function getPatientRezeptName(patient: Patient): string | undefined {
  return new PatientMemoWrapper(patient.memo).getRezeptName();
}

function getPatientMainDisease(patient: Patient): string | undefined {
  return new PatientMemoWrapper(patient.memo).getMainDisease();
}

function kouhiIdListOfVisit(visit: Visit): number[] {
  const ids: number[] = [];
  if (visit.kouhi1Id > 0) ids.push(visit.kouhi1Id);
  if (visit.kouhi2Id > 0) ids.push(visit.kouhi2Id);
  if (visit.kouhi3Id > 0) ids.push(visit.kouhi3Id);
  return ids;
}

function shinryouCommentsOf(shinryou: ShinryouEx): RezeptComment[] {
  return ShinryouMemoWrapper.from(shinryou.memo).getComments();
}

function conductShinryouCommentsOf(cs: ConductShinryouEx): RezeptComment[] {
  return ShinryouMemoWrapper.from(cs.memo).getComments();
}

function conductShinryouAmountOf(cs: ConductShinryouEx): number | undefined {
  const memo = cs.memo;
  if (memo && typeof memo.amount === "number") {
    return memo.amount as number;
  }
  return undefined;
}

// ----- HokenCollector -----

function hokenOfShinryou(
  _shinryou: ShinryouEx,
  shahokokuho: Shahokokuho | undefined,
  koukikourei: Koukikourei | undefined,
  kouhiList: Kouhi[],
): [Shahokokuho | undefined, Koukikourei | undefined, Kouhi[]] {
  return [shahokokuho, koukikourei, kouhiList];
}

function hokenOfConduct(
  _conduct: ConductEx,
  shahokokuho: Shahokokuho | undefined,
  koukikourei: Koukikourei | undefined,
  kouhiList: Kouhi[],
): [Shahokokuho | undefined, Koukikourei | undefined, Kouhi[]] {
  return [shahokokuho, koukikourei, kouhiList];
}

export class HokenCollector {
  shahokokuho: Shahokokuho | undefined = undefined;
  koukikourei: Koukikourei | undefined = undefined;
  kouhiList: Kouhi[] = [];

  addShahokokuho(shahokokuho: Shahokokuho): void {
    if (this.shahokokuho === undefined) {
      this.shahokokuho = shahokokuho;
    } else if (this.shahokokuho.shahokokuhoId !== shahokokuho.shahokokuhoId) {
      throw new Error("Inconsistent shahokokuho");
    }
  }

  addKoukikourei(koukikourei: Koukikourei): void {
    if (this.koukikourei === undefined) {
      this.koukikourei = koukikourei;
    } else if (this.koukikourei.koukikoureiId !== koukikourei.koukikoureiId) {
      throw new Error("Inconsistent koukikourei");
    }
  }

  addKouhi(kouhi: Kouhi): void {
    const index = this.kouhiList.findIndex((k) => k.kouhiId === kouhi.kouhiId);
    if (index < 0) {
      this.kouhiList.push(kouhi);
    }
  }

  add(
    shahokokuho: Shahokokuho | undefined,
    koukikourei: Koukikourei | undefined,
    kouhiList: Kouhi[],
  ): void {
    if (shahokokuho) {
      this.addShahokokuho(shahokokuho);
    }
    if (koukikourei) {
      this.addKoukikourei(koukikourei);
    }
    kouhiList.forEach((kouhi) => this.addKouhi(kouhi));
  }

  finishAdd(): void {
    sortKouhiList(this.kouhiList);
  }

  scanVisits(visits: VisitEx[]): void {
    visits.forEach((visit) => {
      visit.shinryouList.forEach((shinryou) => {
        const [shahokokuho, koukikourei, kouhiList] = hokenOfShinryou(
          shinryou,
          visit.hoken.shahokokuho,
          visit.hoken.koukikourei,
          visit.hoken.kouhiList,
        );
        this.add(shahokokuho, koukikourei, kouhiList);
      });
      visit.conducts.forEach((conduct) => {
        const [shahokokuho, koukikourei, kouhiList] = hokenOfConduct(
          conduct,
          visit.hoken.shahokokuho,
          visit.hoken.koukikourei,
          visit.hoken.kouhiList,
        );
        this.add(shahokokuho, koukikourei, kouhiList);
      });
    });
    this.finishAdd();
  }

  getFutanKubun(): 負担区分コードCode {
    let name = this.kouhiList.map((_k, i) => (i + 1).toString()).join("");
    if (this.shahokokuho || this.koukikourei) {
      name = "H" + name;
    }
    if (!is負担区分コードName(name)) {
      throw new Error("Cannot happen");
    }
    return 負担区分コード[name];
  }

  getFutanKubunOf(
    shahokokuho: Shahokokuho | undefined,
    koukikourei: Koukikourei | undefined,
    kouhiList: Kouhi[],
  ): 負担区分コードCode {
    const kouhiIndexList: number[] = [];
    kouhiList.forEach((kouhi) => {
      const i = this.kouhiList.findIndex((k) => k.kouhiId === kouhi.kouhiId);
      if (i < 0) {
        throw new Error("Cannot happen");
      }
      kouhiIndexList.push(i + 1);
    });
    kouhiIndexList.sort();
    let name = kouhiIndexList.map((i) => i.toString()).join("");
    if (shahokokuho || koukikourei) {
      name = "H" + name;
    }
    if (!is負担区分コードName(name)) {
      throw new Error("Cannot happen");
    }
    return 負担区分コード[name];
  }

  getHoken(): Shahokokuho | Koukikourei | undefined {
    return this.shahokokuho ?? this.koukikourei;
  }
}

// ----- disease related -----

async function adjCodesOfDisease(diseaseId: number): Promise<number[]> {
  const dex: DiseaseData = await getDiseaseEx(diseaseId);
  return dex.adjList.map((e) => e.diseaseAdj.shuushokugocode);
}

const mainDiseaseCache: Record<string, number> = {};

async function resolveMainDisease(mainDiseaseName: string, at: string): Promise<number> {
  const cached = mainDiseaseCache[mainDiseaseName];
  if (cached !== undefined) {
    return cached;
  }
  const code = await resolveByoumeiMasterByName(mainDiseaseName, at);
  if (code === null) {
    throw new Error(`Unknown main disease name: ${mainDiseaseName}`);
  }
  mainDiseaseCache[mainDiseaseName] = code;
  return code;
}

async function diseasesOfPatient(
  patient: Patient,
  firstDay: string,
  lastDay: string,
): Promise<RezeptDisease[]> {
  const result: RezeptDisease[] = [];
  const ds = await listDiseaseActiveAt(patient.patientId, firstDay, lastDay);
  ds.sort((a, b) => a.startDate.localeCompare(b.startDate));
  for (const disease of ds) {
    const adjCodes = await adjCodesOfDisease(disease.diseaseId);
    let endReason: "N" | "C" | "S" | "D";
    switch (disease.endReasonStore) {
      case "N":
      case "C":
      case "S":
      case "D":
        endReason = disease.endReasonStore;
        break;
      default:
        throw new Error("Unknown end reason: " + disease.endReasonStore);
    }
    result.push({
      shoubyoumeicode: disease.shoubyoumeicode,
      adjcodes: adjCodes,
      startDate: disease.startDate,
      endReason,
      isMainDisease: false,
    });
  }
  const mainDiseaseName = getPatientMainDisease(patient);
  if (mainDiseaseName) {
    const code = await resolveMainDisease(mainDiseaseName, firstDay);
    let found = false;
    for (const d of result) {
      if (d.shoubyoumeicode === code) {
        d.isMainDisease = true;
        found = true;
        break;
      }
    }
    if (!found) {
      throw new Error(
        `Cannot find main disease ${mainDiseaseName} in (${patient.patientId}) ${getPatientFullName(patient)}`,
      );
    }
  } else {
    if (result[0]) {
      result[0].isMainDisease = true;
    } else {
      console.log("no disease for patient: ", patient);
    }
  }
  return result;
}

// ----- hoken helpers -----

function shahokokuhoOrKoukikourei(hoken: HokenInfo): Shahokokuho | Koukikourei {
  const ret = hoken.shahokokuho ?? hoken.koukikourei;
  if (ret == undefined) {
    throw new Error("No hoken");
  }
  return ret;
}

export function createHokensha(
  shahokokuho: Shahokokuho | undefined,
  koukikourei: Koukikourei | undefined,
): Hokensha | undefined {
  if (shahokokuho) {
    let futanWari = 3;
    if (shahokokuho.koureiStore > 0) {
      futanWari = shahokokuho.koureiStore;
    }
    return {
      futanWari,
      hokenshaBangou: shahokokuho.hokenshaBangou,
      hihokenshaKigou: shahokokuho.hihokenshaKigou,
      hihokenshaBangou: shahokokuho.hihokenshaBangou,
      isHonnin: shahokokuho.honninStore !== 0,
      isKoureiJukyuusha: shahokokuho.koureiStore > 0,
      edaban: shahokokuho.edaban,
      payer: mkHokenPayer(),
    };
  } else if (koukikourei) {
    return {
      futanWari: koukikourei.futanWari,
      hokenshaBangou: parseInt(koukikourei.hokenshaBangou),
      hihokenshaBangou: koukikourei.hihokenshaBangou,
      payer: mkHokenPayer(),
    };
  } else {
    return undefined;
  }
}

export function createKouhiContextFromVisits(visits: VisitEx[]): KouhiContext {
  const ctx: KouhiContext = {};
  for (const visit of visits) {
    const attr = visit.attributes as Record<string, unknown> | undefined;
    if (attr && attr.nanbyouGendogaku !== undefined) {
      ctx.nanbyouGendogaku = attr.nanbyouGendogaku as number;
    }
  }
  return ctx;
}

// ----- edaban / onshi (simplified) -----

async function resolveEdaban(visits: Visit[]): Promise<string | undefined> {
  // Simplified: only use shahokokuho.edaban. Onshi-based resolution is not ported.
  let edaban: string | undefined = undefined;
  for (const visit of visits) {
    if (visit.shahokokuhoId > 0) {
      const shahokokuho = await getShahokokuho(visit.shahokokuhoId);
      if (shahokokuho.edaban !== "") {
        edaban = shahokokuho.edaban;
      }
    }
  }
  return edaban;
}

const LimitApplicationCertificateClassificationFlag: Record<string, ShotokuKubunCode> = {
  "A01": "ア",
  "A02": "イ",
  "A03": "ウ",
  "A04": "エ",
  "A05": "オ",
  "A06": "オ（境）",
  "B01": "現役並みⅢ",
  "B02": "現役並みⅡ",
  "B03": "現役並みⅠ",
  "B04": "一般",
  "B05": "低所得Ⅱ",
  "B06": "低所得Ⅰ",
  "B07": "低所得Ⅰ（老福）",
  "B08": "低所得Ⅰ（境）",
  "B09": "一般Ⅱ",
  "B10": "一般Ⅰ",
};

async function resolveGendo(visitIds: number[]): Promise<ShotokuKubunCode | undefined> {
  let gendo: ShotokuKubunCode | undefined = undefined;
  for (const visitId of visitIds) {
    const onshi = await findOnshi(visitId);
    if (onshi) {
      const result = parseStoredOnshi(onshi.kakunin);
      if (result.isValid && result.resultItem) {
        const flag = result.resultItem.gendogaku?.classificationFlag;
        if (flag && flag in LimitApplicationCertificateClassificationFlag) {
          gendo = LimitApplicationCertificateClassificationFlag[flag];
        }
      }
    }
  }
  return gendo;
}

async function resolveShotokuKubunOfVisits(
  hoken: Shahokokuho | Koukikourei | undefined,
  visitIds: number[],
): Promise<ShotokuKubunCode | undefined> {
  const gendo = await resolveGendo(visitIds);
  return resolveShotokuKubun(hoken, gendo);
}

// ----- conversion functions -----

function commentsOfVisit(_visit: VisitEx): RezeptComment[] {
  return [];
}

function shoujouShoukiOfVisit(_visit: VisitEx): RezeptShoujouShouki[] {
  return [];
}

function resolveShinryouShikibetsu(master: ShinryouMaster): 診療識別コードCode {
  const shinryouShubetsu = Math.floor(parseInt(master.shuukeisaki) / 10).toString();
  if (!is診療識別コードCode(shinryouShubetsu)) {
    throw new Error("Unknown 診療識別コード: " + shinryouShubetsu);
  }
  return shinryouShubetsu;
}

function cvtToRezeptShinryou(
  shinryou: ShinryouEx,
  hoken: HokenInfo,
  hokenCollector: HokenCollector,
): RezeptShinryou {
  const [shahokokuho, koukikourei, kouhiList] = hokenOfShinryou(
    shinryou,
    hoken.shahokokuho,
    hoken.koukikourei,
    hoken.kouhiList,
  );
  return {
    shikibetsuCode: resolveShinryouShikibetsu(shinryou.master),
    futanKubun: hokenCollector.getFutanKubunOf(shahokokuho, koukikourei, kouhiList),
    master: {
      shinryoucode: shinryou.master.shinryoucode,
      tensuu: parseInt(shinryou.master.tensuuStore),
      name: shinryou.master.name,
      houkatsukensa: shinryou.master.houkatsukensa,
      chuukasan: shinryou.master.chuukasan,
      chuukasanOrder: shinryou.master.chuukasanOrder,
    },
    comments: shinryouCommentsOf(shinryou),
  };
}

function shikibetsuOfConduct(conductKindCode: number): 診療識別コードCode {
  switch (conductKindCode) {
    case 3:
      return 診療識別コード.画像診断;
    default:
      return 診療識別コード.処置;
  }
}

function cvtToRezeptConductShinryou(cs: ConductShinryouEx): RezeptConductShinryou {
  return {
    master: {
      shinryoucode: cs.master.shinryoucode,
      tensuu: parseInt(cs.master.tensuuStore),
      name: cs.master.name,
      houkatsukensa: cs.master.houkatsukensa,
      chuukasan: cs.master.chuukasan,
      chuukasanOrder: cs.master.chuukasanOrder,
    },
    comments: conductShinryouCommentsOf(cs),
    amount: conductShinryouAmountOf(cs),
  };
}

function cvtToRezeptConductDrug(cd: ConductDrugEx): RezeptConductDrug {
  return {
    master: {
      iyakuhincode: cd.master.iyakuhincode,
      yakka: parseFloat(cd.master.yakkaStore),
      name: cd.master.name,
      unit: cd.master.unit,
    },
    amount: cd.amount,
    comments: [],
  };
}

function cvtToRezeptConductKizai(ck: ConductKizaiEx): RezeptConductKizai {
  return {
    master: {
      kizaicode: ck.master.kizaicode,
      kingaku: parseFloat(ck.master.kingakuStore),
      name: ck.master.name,
      unit: ck.master.unit,
    },
    amount: ck.amount,
    comments: [],
  };
}

function cvtToRezeptConduct(
  conduct: ConductEx,
  hoken: HokenInfo,
  hokenCollector: HokenCollector,
): RezeptConduct {
  const [shahokokuho, koukikourei, kouhiList] = hokenOfConduct(
    conduct,
    hoken.shahokokuho,
    hoken.koukikourei,
    hoken.kouhiList,
  );
  const kindCode = conductKindToCode(conduct.kind);
  return {
    shikibetsuCode: shikibetsuOfConduct(kindCode),
    futanKubun: hokenCollector.getFutanKubunOf(shahokokuho, koukikourei, kouhiList),
    shinryouList: conduct.shinryouList.map((cs) => cvtToRezeptConductShinryou(cs)),
    drugList: conduct.drugs.map((cd) => cvtToRezeptConductDrug(cd)),
    kizaiList: conduct.kizaiList.map((ck) => cvtToRezeptConductKizai(ck)),
  };
}

export async function cvtModelVisitToRezeptVisit(
  visitEx: VisitEx,
  hokenCollector: HokenCollector,
): Promise<RezeptVisit> {
  return {
    visitedAt: visitEx.visitedAt.substring(0, 10),
    shinryouList: visitEx.shinryouList.map((shinryou) =>
      cvtToRezeptShinryou(shinryou, visitEx.hoken, hokenCollector),
    ),
    conducts: visitEx.conducts.map((conduct) =>
      cvtToRezeptConduct(conduct, visitEx.hoken, hokenCollector),
    ),
    shoujouShoukiList: shoujouShoukiOfVisit(visitEx),
    comments: commentsOfVisit(visitEx),
  };
}

export async function cvtModelVisitsToRezeptVisits(
  visits: VisitEx[],
  hokenCollector: HokenCollector,
): Promise<RezeptVisit[]> {
  return await Promise.all(
    visits.map((visit) => cvtModelVisitToRezeptVisit(visit, hokenCollector)),
  );
}

// ----- cvtVisitsToUnit -----

export async function cvtVisitsToUnit(modelVisits: Visit[]): Promise<RezeptUnit> {
  if (modelVisits.length === 0) {
    throw new Error("Cannot happen");
  }
  const visitExList: VisitEx[] = await Promise.all(
    modelVisits.map((mv) => getVisitEx(mv.visitId)),
  );
  const hokenCollector = new HokenCollector();
  hokenCollector.scanVisits(visitExList);
  const visits: RezeptVisit[] = await Promise.all(
    visitExList.map((visitEx) => cvtModelVisitToRezeptVisit(visitEx, hokenCollector)),
  );
  const futanWari = getFutanWari(
    shahokokuhoOrKoukikourei(visitExList[0].hoken),
    visitExList[0].visitedAt,
    visitExList[0].patient.birthday,
  );
  const hokensha: Hokensha | undefined = createHokensha(
    hokenCollector.shahokokuho,
    hokenCollector.koukikourei,
  );
  if (hokensha) {
    hokensha.edaban = await resolveEdaban(modelVisits);
  }
  const kouhiRegistry = new KouhiRegistry();
  const kouhiContext: KouhiContext = createKouhiContextFromVisits(visitExList);
  const kouhiList: RezeptKouhi[] = hokenCollector.kouhiList.map((kouhi) => {
    const payer: Payer = kouhiRegistry.get(kouhi, kouhiContext);
    return {
      futansha: kouhi.futansha,
      jukyuusha: kouhi.jukyuusha,
      payer,
    };
  });
  const shotokuKubun: ShotokuKubunCode | undefined = await resolveShotokuKubunOfVisits(
    hokenCollector.shahokokuho ?? hokenCollector.koukikourei,
    modelVisits.map((visit) => visit.visitId),
  );
  if (shotokuKubun === "一般Ⅱ") {
    // 配慮措置：令和７年９月３０日まで
    const at: string = modelVisits[0].visitedAt;
    const year = parseInt(at.substring(0, 4));
    const month = parseInt(at.substring(5, 7));
    if (year <= 2024 || (year === 2025 && month <= 9)) {
      if (hokensha) {
        hokensha.payer = mkHokenHairyosochi();
      }
    }
  }
  const modelPatient: Patient = visitExList[0].patient;
  const patientId: number = modelPatient.patientId;
  let sex: "M" | "F" = "M";
  if (modelPatient.sex === "F") {
    sex = "F";
  }
  const patient: RezeptPatient = {
    name: getPatientRezeptName(modelPatient) ?? getPatientFullName(modelPatient, "　"),
    sex,
    birthday: modelPatient.birthday,
    patientId: patientId.toString(),
  };
  const visitedAt = modelVisits[0].visitedAt.substring(0, 10);
  const [firstDay, lastDay] = firstAndLastDayOf(visitedAt);
  const diseases: RezeptDisease[] = await diseasesOfPatient(modelPatient, firstDay, lastDay);
  let optIsKoukikourei = false;
  if (hokensha && isKoukikourei(hokensha.hokenshaBangou)) {
    optIsKoukikourei = true;
  }
  const paymentSetting: Partial<PaymentSetting> = createPaymentSetting(
    futanWari,
    sqlDateToObject(modelVisits[0].visitedAt),
    sqlDateToObject(visitExList[0].patient.birthday),
    shotokuKubun,
    optIsKoukikourei,
  );
  return {
    visits,
    patient,
    hokensha,
    kouhiList,
    shotokuKubun,
    diseases,
    paymentSetting,
  };
}

// ----- loadVisits / loadVisitsForPatient -----

export function hasHokenOrKouhi(visit: Visit): boolean {
  if (visit.shahokokuhoId > 0 && visit.koukikoureiId > 0) {
    throw new Error("重複保険：" + visit.visitId);
  }
  if (visit.shahokokuhoId > 0 || visit.koukikoureiId > 0) {
    return true;
  }
  return visit.kouhi1Id > 0 || visit.kouhi2Id > 0 || visit.kouhi3Id > 0;
}

async function listVisitForRezept(year: number, month: number): Promise<Visit[]> {
  const visits = await listVisitByMonth(year, month);
  return visits.filter(hasHokenOrKouhi);
}

function classifyByPatient(visits: Visit[]): Map<number, Visit[]> {
  const map: Map<number, Visit[]> = new Map();
  visits.forEach((visit) => {
    const bind = map.get(visit.patientId);
    if (bind) {
      bind.push(visit);
    } else {
      map.set(visit.patientId, [visit]);
    }
  });
  return map;
}

function classify<K, V>(items: [K, V][]): Map<K, V[]> {
  const map: Map<K, V[]> = new Map();
  items.forEach(([k, v]) => {
    const bind = map.get(k);
    if (bind) {
      bind.push(v);
    } else {
      map.set(k, [v]);
    }
  });
  return map;
}

async function classifyBySeikyuuSaki(visits: Visit[]): Promise<{
  社保基金: Visit[];
  国保連合: Visit[];
}> {
  const shahoList: Visit[] = [];
  const kokuhoList: Visit[] = [];
  await Promise.all(
    visits.map(async (visit) => {
      if (await isForKokuhoRengou(visit)) {
        kokuhoList.push(visit);
      } else {
        shahoList.push(visit);
      }
    }),
  );
  return {
    社保基金: shahoList,
    国保連合: kokuhoList,
  };
}

// Kouhi memo 公費単独請求先
// { "kouhi-tandoku-seikyuu-saki": "shaho" } -- 社保基金
// { "kouhi-tandoku-seikyuu-saki": "kokuho" } -- 国保連合
export async function isForKokuhoRengou(visit: Visit): Promise<boolean> {
  if (visit.shahokokuhoId > 0) {
    const shahokokuho = await getShahokokuho(visit.shahokokuhoId);
    return is国保(shahokokuho.hokenshaBangou);
  } else if (visit.koukikoureiId > 0) {
    return true;
  } else {
    const kouhiIds = kouhiIdListOfVisit(visit);
    const kouhiList: Kouhi[] = await Promise.all(kouhiIds.map((id) => getKouhi(id)));
    sortKouhiList(kouhiList);
    if (kouhiList.length === 0) {
      throw new Error("No hoken and no kouhi: " + JSON.stringify(visit));
    }
    const memo = parseKouhiMemo(kouhiList[0]);
    const seikyuu = memo["kouhi-tandoku-seikyuu-saki"];
    if (!seikyuu) {
      throw new Error(
        "Cannot resolve kouhi-tandoku-seikyuu-saki: " + JSON.stringify(kouhiList[0]),
      );
    }
    if (seikyuu === "shaho") {
      return false;
    } else if (seikyuu === "kokuho") {
      return true;
    } else {
      throw new Error(
        "Unknown seikyuu saki (should be 'shaho' or 'kokuho'): " + String(seikyuu),
      );
    }
  }
}

function is国保(hokenshaBangou: number): boolean {
  return hokenshaBangou < 1000000;
}

export function sortKouhiList(kouhiList: Kouhi[]): void {
  function houbetsu(futansha: number): number {
    return Math.floor(futansha / 1000000);
  }

  function calcOrder(futansha: number): number {
    const hb = houbetsu(futansha);
    let order = KouhiOrderMap[hb];
    if (order === undefined) {
      if (isMaruTo(futansha)) {
        order = 100;
      } else {
        order = futansha;
      }
    }
    return order;
  }
  kouhiList.sort((a, b) => calcOrder(a.futansha) - calcOrder(b.futansha));
}

function isMaruTo(futanshaBangou: number): boolean {
  return [
    51136018, 83136010, 51137016, 82138009, 82134008, 82137001, 82137555, 82137670,
    82137530, 38136016, 38136024, 87136008, 93137008, 83133007,
  ].includes(futanshaBangou);
}

async function classifyByHokenOnlyShubetsu(visits: Visit[]): Promise<Map<string, Visit[]>> {
  const items: [string, Visit][] = await Promise.all(
    visits.map(async (visit) => {
      const shahokokuho =
        visit.shahokokuhoId > 0 ? await getShahokokuho(visit.shahokokuhoId) : undefined;
      const koukikourei =
        visit.koukikoureiId > 0 ? await getKoukikourei(visit.koukikoureiId) : undefined;
      const hokensha = createHokensha(shahokokuho, koukikourei);
      const shubetsu = resolve保険種別(hokensha, 0);
      const hokenshaBangou1 = shahokokuho ? shahokokuho.hokenshaBangou : 0;
      const hokenshaBangou2 = koukikourei ? parseInt(koukikourei.hokenshaBangou) : 0;
      const encode = `${shubetsu}|${hokenshaBangou1}|${hokenshaBangou2}`;
      return [encode, visit];
    }),
  );
  return classify(items);
}

async function doLoadVisits(
  visits: Visit[],
): Promise<{ shaho: Visit[][]; kokuho: Visit[][] }> {
  const patientVisitsMap = classifyByPatient(visits);
  const shahoList: Visit[][] = [];
  const kokuhoList: Visit[][] = [];
  for (const patientId of patientVisitsMap.keys()) {
    const vs = patientVisitsMap.get(patientId)!;
    const seikyuu = await classifyBySeikyuuSaki(vs);
    Array.from((await classifyByHokenOnlyShubetsu(seikyuu.社保基金)).values()).forEach((g) =>
      shahoList.push(g),
    );
    Array.from((await classifyByHokenOnlyShubetsu(seikyuu.国保連合)).values()).forEach((g) =>
      kokuhoList.push(g),
    );
  }
  return {
    shaho: shahoList,
    kokuho: kokuhoList,
  };
}

export async function loadVisits(
  year: number,
  month: number,
): Promise<{ shaho: Visit[][]; kokuho: Visit[][] }> {
  const visits = await listVisitForRezept(year, month);
  return doLoadVisits(visits);
}

export async function loadVisitsForPatient(
  year: number,
  month: number,
  patientId: number,
): Promise<{ shaho: Visit[][]; kokuho: Visit[][] }> {
  const visitIds = await listVisitIdByPatientAndMonth(patientId, year, month);
  let visits = await Promise.all(visitIds.map((visitId) => getVisit(visitId)));
  visits = visits.filter((v) => v.shahokokuhoId > 0 || v.koukikoureiId > 0 || hasHokenOrKouhi(v));
  return doLoadVisits(visits);
}
