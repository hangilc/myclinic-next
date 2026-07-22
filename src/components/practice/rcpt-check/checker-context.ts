import {
  batchEnterShinryou,
  deleteShinryou,
  enterDiseaseEx,
  findOnshi,
  getConductShinryou,
  getConfig,
  getDiseaseEx,
  getPatient,
  getVisitEx,
  listDiseaseActiveAt,
  listShinryouForVisit,
  listVisitDatesByPatientAndShinryoucode,
  listVisitIdByDateIntervalAndPatient,
  updateConductShinryou,
  updatePatient,
  updateShinryou,
} from "@/lib/api";
import { DateWrapper, type DateWrapperLike } from "@/lib/date-wrapper";
import { extractDrugNames } from "@/lib/extract-drug-names";
import { ConductShinryouEx } from "@/lib/models/conduct-shinryou-ex";
import { Disease } from "@/lib/models/disease";
import { Patient } from "@/lib/models/patient";
import { VisitEx } from "@/lib/models/visit-ex";
import { PatientMemoWrapper } from "@/lib/wrappers/patient-memo-wrapper";

export interface CheckerContext {
  getVisitedAt(visitId: number): Promise<string>;
  listShinryouNames(
    visitId: number,
  ): Promise<{ shinryouId: number; shinryoucode: number; name: string }[]>;
  listConductShinryouNames(
    visitId: number,
  ): Promise<{ conductShinryouId: number; name: string }[]>;
  listShohouDrugNames(visitId: number): Promise<string[]>;
  listShinryouDatesByCode(shinryoucode: number): Promise<string[]>;
  getShinryouMemo(
    visitId: number,
    shinryouId: number,
  ): Promise<Record<string, unknown>>;
  getConductShinryouMemo(
    visitId: number,
    conductShinryouId: number,
  ): Promise<Record<string, unknown>>;
  countBillingItems(visitId: number): Promise<number>;
  hasOnshi(visitId: number): Promise<boolean>;
  listDiseaseAt(at: string): Promise<Disease[]>;
  listDiseaseNamesAt(at: string): Promise<string[]>;
  getMainDisease(): Promise<string | undefined>;
  listVisitIdsByDateInterval(
    fromDate: string,
    uptoDate: string,
  ): Promise<number[]>;
  getConfig(key: string): Promise<unknown>;
  isShoshinName(name: string): boolean;
  isSaishinName(name: string): boolean;
  getShoshinCode(at: DateWrapperLike): number;
  getSaishinCode(at: DateWrapperLike): number;
  getSeikatsuKanri2Code(at: DateWrapperLike): number;
  getGairaiDataKasanCode(at: DateWrapperLike): number;
  modifyShinryouMemoFixer(
    visitId: number,
    shinryouId: number,
    modifier: (src: Record<string, unknown>) => void,
  ): () => Promise<void>;
  modifyConductShinryouMemoFixer(
    conductShinryouId: number,
    modifier: (src: Record<string, unknown>) => void,
  ): () => Promise<void>;
  enterShinryouFixer(visitId: number, shinryoucode: number): () => Promise<void>;
  deleteShinryouFixer(visitId: number, shinryouId: number): () => Promise<void>;
  enterDiseaseFixer(
    byoumeicode: number,
    adjCodes: number[],
    startDate: string,
  ): () => Promise<void>;
  setMainDiseaseFixer(name: string): () => Promise<void>;
}

export class CheckerContextImpl implements CheckerContext {
  patientId: number;
  diseaseCache: Record<string, Disease[]>;
  diseaseNameCache: Record<number, string>;
  visitCache: Record<number, VisitEx>;
  patientCache: Patient | undefined;

  constructor(patientId: number) {
    this.patientId = patientId;
    this.diseaseCache = {};
    this.diseaseNameCache = {};
    this.visitCache = {};
    this.patientCache = undefined;
  }

  modifyConductShinryouMemoFixer(
    conductShinryouId: number,
    modifier: (src: Record<string, unknown>) => void,
  ): () => Promise<void> {
    return async () => {
      const curr = await getConductShinryou(conductShinryouId);
      let memo = curr.memo ? {...curr.memo } : {};
      modifier(memo);
      if (Object.keys(memo).length === 0) {
        delete curr.memo;
      } else {
        curr.memo = memo;
      }
      await updateConductShinryou(curr);
    };
  }

  modifyShinryouMemoFixer(
    visitId: number,
    shinryouId: number,
    modifier: (src: Record<string, unknown>) => void,
  ): () => Promise<void> {
    return async () => {
      const list = await listShinryouForVisit(visitId);
      const curr = list.find((s) => s.shinryouId === shinryouId);
      if (curr === undefined) {
        throw new Error(`cannot find shinryou: ${visitId} ${shinryouId}`);
      }
      const memo = curr.memo ? { ...curr.memo } : {};
      modifier(memo);
      if (Object.keys(memo).length === 0) {
        delete curr.memo;
      } else {
        curr.memo = memo;
      }
      await updateShinryou(curr);
      delete this.visitCache[visitId];
    };
  }

  async getConductShinryouMemo(
    visitId: number,
    conductShinryouId: number,
  ): Promise<Record<string, unknown>> {
    const s = await this.getConductShinryou(visitId, conductShinryouId);
    return s.memo ?? {};
  }

  async getShinryouMemo(
    visitId: number,
    shinryouId: number,
  ): Promise<Record<string, unknown>> {
    const visit = await this.getVisit(visitId);
    const s = visit.shinryouList.find((s) => s.shinryouId === shinryouId);
    if (s === undefined) {
      throw new Error(`cannot find shinryou: ${visitId} ${shinryouId}`);
    }
    return s.memo ?? {};
  }

  async getConductShinryou(
    visitId: number,
    conductShinryouId: number,
  ): Promise<ConductShinryouEx> {
    const v = await this.getVisit(visitId);
    for (const c of v.conducts) {
      for (const s of c.shinryouList) {
        if (s.conductShinryouId === conductShinryouId) {
          return s;
        }
      }
    }
    throw new Error(
      `cannot find conduct shinryou: ${visitId} ${conductShinryouId}`,
    );
  }

  async countBillingItems(visitId: number): Promise<number> {
    const visit = await this.getVisit(visitId);
    let n = visit.shinryouList.length + visit.drugs.length;
    for (const c of visit.conducts) {
      n += c.shinryouList.length + c.drugs.length + c.kizaiList.length;
    }
    return n;
  }

  async hasOnshi(visitId: number): Promise<boolean> {
    return (await findOnshi(visitId)) != null;
  }

  async listDiseaseNamesAt(at: string): Promise<string[]> {
    const ds = await this.listDiseaseAt(at);
    return Promise.all(ds.map((d) => this.getDiseaseName(d.diseaseId)));
  }

  async getDiseaseName(diseaseId: number): Promise<string> {
    if (!(diseaseId in this.diseaseNameCache)) {
      const ex = await getDiseaseEx(diseaseId);
      this.diseaseNameCache[diseaseId] = ex.byoumeiMaster.name;
    }
    return this.diseaseNameCache[diseaseId];
  }

  async getPatient(): Promise<Patient> {
    if (this.patientCache === undefined) {
      this.patientCache = await getPatient(this.patientId);
    }
    return this.patientCache;
  }

  async getMainDisease(): Promise<string | undefined> {
    const patient = await this.getPatient();
    return new PatientMemoWrapper(patient.memo).getMainDisease();
  }

  async listVisitIdsByDateInterval(
    fromDate: string,
    uptoDate: string,
  ): Promise<number[]> {
    return listVisitIdByDateIntervalAndPatient(
      fromDate,
      uptoDate,
      this.patientId,
    );
  }

  async getConfig(key: string): Promise<unknown> {
    return getConfig(key);
  }

  enterShinryouFixer(visitId: number, shinryoucode: number): () => Promise<void> {
    return async () => {
      await batchEnterShinryou(visitId, [shinryoucode]);
      delete this.visitCache[visitId];
    };
  }

  deleteShinryouFixer(visitId: number, shinryouId: number): () => Promise<void> {
    return async () => {
      await deleteShinryou(shinryouId);
      delete this.visitCache[visitId];
    };
  }

  enterDiseaseFixer(
    byoumeicode: number,
    adjCodes: number[],
    startDate: string,
  ): () => Promise<void> {
    return async () => {
      await enterDiseaseEx({
        patientId: this.patientId,
        byoumeicode,
        startDate,
        adjCodes,
      });
      this.diseaseCache = {};
    };
  }

  setMainDiseaseFixer(name: string): () => Promise<void> {
    return async () => {
      const patient = await getPatient(this.patientId);
      const wrapper = new PatientMemoWrapper(patient.memo);
      wrapper.setMainDisease(name);
      await updatePatient({ ...patient, memo: wrapper.toMemo() });
      this.patientCache = undefined;
    };
  }

  isShoshinName(name: string): boolean {
    return ["初診", "初診料"].includes(name);
  }

  isSaishinName(name: string): boolean {
    return ["再診（診療所）", "再診", "再診料", "同日再診（診療所）", "同日再診", "同日再診料"].includes(name);
  }

  // 初診・初診料のshinryoucode（2006-04-01以降有効）
  getShoshinCode(at: DateWrapperLike): number {
    const date = DateWrapper.from(at).asSqlDate();
    if (date >= "2006-04-01") {
      return 111000110;
    }
    throw new Error(`初診料のshinryoucodeを解決できません：${date}`);
  }

  // 再診・再診料のshinryoucode（2010-04-01以降有効）
  getSaishinCode(at: DateWrapperLike): number {
    const date = DateWrapper.from(at).asSqlDate();
    if (date >= "2010-04-01") {
      return 112007410;
    }
    throw new Error(`再診料のshinryoucodeを解決できません：${date}`);
  }

  // 生活習慣病管理料２のshinryoucode（2024-06-01以降有効）
  getSeikatsuKanri2Code(at: DateWrapperLike): number {
    const date = DateWrapper.from(at).asSqlDate();
    if (date >= "2024-06-01") {
      return 113707110;
    }
    throw new Error(`生活習慣病管理料２のshinryoucodeを解決できません：${date}`);
  }

  // 外来データ提出加算（生活習慣病管理料１・２）のshinryoucode
  // （2024-06-01〜2026-05-28に有効。2026年改定で廃止）
  getGairaiDataKasanCode(at: DateWrapperLike): number {
    const date = DateWrapper.from(at).asSqlDate();
    if (date >= "2024-06-01" && date <= "2026-05-28") {
      return 113042070;
    }
    throw new Error(
      `外来データ提出加算（生活習慣病管理料１・２）のshinryoucodeを解決できません：${date}`,
    );
  }

  async getVisitedAt(visitId: number): Promise<string> {
    return (await this.getVisit(visitId)).visitedAt;
  }

  async listShinryouNames(visitId: number): Promise<
    {
      shinryouId: number;
      shinryoucode: number;
      name: string;
    }[]
  > {
    return (await this.getVisit(visitId)).shinryouList.map((s) => ({
      shinryouId: s.shinryouId,
      shinryoucode: s.shinryoucode,
      name: s.master.name,
    }));
  }

  async listConductShinryouNames(visitId: number): Promise<
    {
      conductShinryouId: number;
      name: string;
    }[]
  > {
    return (await this.getVisit(visitId)).conducts
      .flatMap((c) => c.shinryouList)
      .map((s) => ({
        conductShinryouId: s.conductShinryouId,
        name: s.master.name,
      }));
  }

  // 処方（電子処方箋）は visit_text の memo に記録されるため、
  // visit.texts から処方薬の薬品名称を取り出す。
  async listShohouDrugNames(visitId: number): Promise<string[]> {
    return extractDrugNames((await this.getVisit(visitId)).texts);
  }

  // この患者が指定の診療行為を算定した受診日（古い順）を返す。
  async listShinryouDatesByCode(shinryoucode: number): Promise<string[]> {
    return listVisitDatesByPatientAndShinryoucode(this.patientId, shinryoucode);
  }

  async listDiseaseAt(at: string): Promise<Disease[]> {
    if (at.length > 10) {
      at = at.substring(0, 10);
    }
    if (at in this.diseaseCache) {
      return this.diseaseCache[at];
    }
    const value = await listDiseaseActiveAt(this.patientId, at, at);
    this.diseaseCache[at] = value;
    return value;
  }

  async getVisit(visitId: number): Promise<VisitEx> {
    if (visitId in this.visitCache) {
      return this.visitCache[visitId];
    }
    const value = await getVisitEx(visitId);
    this.visitCache[visitId] = value;
    return value;
  }

  async filterConductShinryou(
    visitId: number,
    pred: (s: ConductShinryouEx) => boolean,
  ): Promise<ConductShinryouEx[]> {
    const visit = await this.getVisit(visitId);
    return visit.conducts.flatMap((c) => c.shinryouList).filter(pred);
  }
}
