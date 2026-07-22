import type { ConductEx } from "@/lib/models/conduct-ex";
import type { ConductKizaiEx } from "@/lib/models/conduct-kizai-ex";
import type { ConductShinryouEx } from "@/lib/models/conduct-shinryou-ex";
import type { Kouhi } from "@/lib/models/kouhi";
import type { Koukikourei } from "@/lib/models/koukikourei";
import type { Shahokokuho } from "@/lib/models/shahokokuho";
import type { ShinryouEx } from "@/lib/models/shinryou-ex";
import type { ShinryouMaster } from "@/lib/models/shinryou-master";
import type { VisitEx } from "@/lib/models/visit-ex";
import { getVisitEx, listVisitIdByPatientAndMonth } from "@/lib/api";
import { isHoukatsuGroup, type HoukatsuGroup, getHoukatsuStep, houkatsuTenOf } from "@/lib/rezept";
import { rev診療識別コード } from "@/lib/rezept/codes";
import {
  calcPayments, mkHokenPayer, type Payer, reorderPayers, PayerObject,
  type PaymentSetting,
  mkKouhiHibakushaIppan, mkKouhiNanbyou, mkMaruAo, mkMaruShoFutanAri,
  mkMaruShoFutanNashi, mkMaruToHibakushaNoKo, mkMaruToTaikiosen, mkUnknownPayer,
} from "@/lib/rezept/futan/calc";
import { isUnder70, isBirthday75 } from "@/lib/rezept/gendogaku";
import { is診療識別コードCode, type ShotokuKubunCode, type 診療識別コードCode, type 診療識別コードName } from "@/lib/rezept/codes";
import { kizaiKingakuToTen, roundTo10 } from "@/lib/rezept/helper";
import { sqlDateToObject, type DateWrapperLike, DateWrapper } from "@/lib/date-wrapper";
import { getKouhiOrderWeight } from "@/lib/rezept/kouhi-order";

// ---- type guards ----

function isShahokokuho(hoken: Shahokokuho | Koukikourei): hoken is Shahokokuho {
  return "shahokokuhoId" in hoken;
}

// ---- kouhi memo helper ----

function parseKouhiMemo(kouhi: Kouhi): Record<string, unknown> {
  try {
    return kouhi.memo ? JSON.parse(kouhi.memo) : {};
  } catch {
    return {};
  }
}

// ---- utility functions (from myclinic-util) ----

function eqArray<T>(a: T[], b: T[]): boolean {
  if (a.length !== b.length) return false;
  for (let i = 0; i < a.length; i++) {
    if (a[i] !== b[i]) return false;
  }
  return true;
}

function groupByGeneric<K, V, A>(
  getKey: (item: V) => K,
  items: V[],
  eqKey: (a: K, b: K) => boolean,
  emptyAcc: () => A,
  accFn: (acc: A, item: V) => A,
): [K, A][] {
  const groups: [K, A][] = [];
  items.forEach(item => {
    const key = getKey(item);
    const found = groups.find(g => eqKey(g[0], key));
    if (found) {
      found[1] = accFn(found[1], item);
    } else {
      groups.push([key, accFn(emptyAcc(), item)]);
    }
  });
  return groups;
}

// ---- from futan-wari.ts ----

function isUnder6(birthdate: DateWrapperLike, at: DateWrapperLike): boolean {
  const b6 = DateWrapper.from(birthdate).incYear(6).incDay(-1);
  const march31 = DateWrapper.fromYearMonthDay(b6.getYear(), 3, 31);
  let d = march31;
  if (b6.isAfter(march31)) {
    d = march31.incYear(1);
  }
  return DateWrapper.from(at).isBeforeOrEqual(d);
}

function resolveFutanWari(hoken: Shahokokuho | Koukikourei, testUnder6: () => boolean): number {
  if (isShahokokuho(hoken)) {
    if (hoken.koureiStore > 0) {
      return hoken.koureiStore;
    } else {
      return testUnder6() ? 2 : 3;
    }
  } else {
    return hoken.futanWari;
  }
}

// ---- from resolve-payer.ts ----

export interface KouhiContext {
  nanbyouGendogaku?: number;
}

export function resolveKouhiPayer(kouhi: Kouhi, ctx: KouhiContext): Payer {
  switch (part(kouhi.futansha, 5)) {
    case 89135:
    case 89137: {
      return mkMaruAo();
    }
    case 80136: return mkMaruShoFutanAri(18000);
    case 80137: return mkMaruShoFutanNashi();
  }
  switch (kouhi.futansha) {
    case 82134008: return mkMaruToHibakushaNoKo();
    case 82137670: case 82137530: return mkMaruToTaikiosen(6000);
    case 82137001: case 82137555: return mkMaruToTaikiosen(0);
    default: break;
  }
  const houbetsu = part(kouhi.futansha, 2);
  switch (houbetsu) {
    case 19: {
      return mkKouhiHibakushaIppan();
    }
    case 54: {
      const memo = parseKouhiMemo(kouhi);
      const gendogaku = ctx.nanbyouGendogaku ?? (memo.gendogaku as number | undefined) ?? 100000;
      return mkKouhiNanbyou(gendogaku);
    }
    default: break;
  }
  console.error("Unknown kouhi futansha", kouhi);
  return mkUnknownPayer();
}

function part(futansha: number, len: number): number {
  let d = 1;
  for (let i = 0; i < (8 - len); i++) {
    d *= 10;
  }
  return Math.floor(futansha / d);
}

// ---- from rezept-adapter.ts (stubs / adapted) ----

async function resolveGendo(_visitIds: number[]): Promise<ShotokuKubunCode | undefined> {
  // TODO: implement when onshi support is added
  return undefined;
}

export function resolveShotokuKubun(
  hoken: Shahokokuho | Koukikourei | undefined,
  gendo: ShotokuKubunCode | undefined
): ShotokuKubunCode | undefined {
  if (gendo) {
    return gendo;
  }
  if (hoken === undefined) {
    return undefined;
  }
  if (!isShahokokuho(hoken)) {
    switch (hoken.futanWari) {
      case 3: return "現役並みⅢ";
      case 2: return "一般Ⅱ";
      case 1: return "一般Ⅰ";
    }
  } else {
    switch (hoken.koureiStore) {
      case 3: return "現役並みⅢ";
      case 2:
      case 1:
        return "一般";
      default: break;
    }
  }
  return undefined;
}

// ---- meisai types ----

export const MeisaiSectionStrings = ["初・再診料", "医学管理等", "在宅医療", "検査", "画像診断", "投薬", "注射", "処置", "その他"] as const;
export type MeisaiSection = typeof MeisaiSectionStrings[number];

interface MeisaiItem {
  section: MeisaiSection;
  ten: number;
  label: string;
  count: number;
}

export interface Meisai {
  items: MeisaiItem[];
  futanWari: number;
  charge: number;
}

export function totalTenOfMeisaiItems(items: MeisaiItem[]): number {
  return items.reduce((acc, ele) => acc + ele.ten * ele.count, 0);
}

// ---- MeisaiWrapper ----

export class MeisaiWrapper {
  private meisai: Meisai;

  constructor(meisai: Meisai) {
    this.meisai = meisai;
  }

  get items(): MeisaiItem[] {
    return this.meisai.items;
  }

  get futanWari(): number {
    return this.meisai.futanWari;
  }

  get charge(): number {
    return this.meisai.charge;
  }

  getInterface(): Meisai {
    return this.meisai;
  }

  totalTen(): number {
    return this.meisai.items.reduce((acc, ele) => acc + ele.ten, 0);
  }

  getGrouped(): Map<MeisaiSection, { sectionName: string, sectionTotalTen: number, items: MeisaiItem[] }> {
    const itemsMap: Map<MeisaiSection, MeisaiItem[]> = new Map();
    this.meisai.items.forEach(item => {
      const sect = item.section;
      let b = itemsMap.get(sect);
      if (b === undefined) {
        b = [];
        itemsMap.set(sect, b);
      }
      b.push(item);
    })
    const result: Map<MeisaiSection, { sectionName: string, sectionTotalTen: number, items: MeisaiItem[] }> = new Map();
    for (const [sect, items] of itemsMap.entries()) {
      result.set(sect, ({
        sectionName: sect,
        sectionTotalTen: items.reduce((acc, ele) => acc + ele.ten, 0),
        items,
      }))
    }
    return result;
  }
}

// ---- shinryou shikibetsu mapping ----

const ShinryouShikibetsuCodeNameToMeisaiSectionMap: { [K in 診療識別コードName]: MeisaiSection } = {
  "全体に係る識別コード": "その他",
  "初診": "初・再診料",
  "再診": "初・再診料",
  "医学管理": "医学管理等",
  "在宅": "在宅医療",
  "投薬・内服": "投薬",
  "投薬・屯服": "投薬",
  "投薬・外用": "投薬",
  "投薬・調剤": "投薬",
  "投薬・処方": "投薬",
  "投薬・麻毒": "投薬",
  "投薬・調基": "投薬",
  "投薬・その他": "投薬",
  "注射・皮下筋肉内": "注射",
  "注射・静脈内": "注射",
  "注射・その他": "注射",
  "薬剤料減点": "注射",
  "処置": "処置",
  "手術": "その他",
  "麻酔": "その他",
  "検査・病理": "検査",
  "画像診断": "画像診断",
  "その他": "その他",
  "全体に係る識別コード９９": "その他",
};

function shinryouShikibetsuCodeNameToMeisaiSection(shikibetsu: 診療識別コードName): MeisaiSection {
  return ShinryouShikibetsuCodeNameToMeisaiSectionMap[shikibetsu];
}

function shinryouMasterToShinryouShikibetsuCodeCode(master: ShinryouMaster): 診療識別コードCode {
  const shinryouShubetsu = Math.floor(parseInt(master.shuukeisaki) / 10).toString();
  if (!is診療識別コードCode(shinryouShubetsu)) {
    throw new Error("Unknown 診療識別コード: " + shinryouShubetsu);
  }
  return shinryouShubetsu;
}

function shinryouMasterToMeisaiSection(master: ShinryouMaster): MeisaiSection {
  const code = shinryouMasterToShinryouShikibetsuCodeCode(master);
  const name = rev診療識別コード[code];
  return shinryouShikibetsuCodeNameToMeisaiSection(name);
}

// ---- houkatsu collector ----

class HoukatsuCollector {
  map: Map<HoukatsuGroup, ShinryouEx[]> = new Map();

  add(group: HoukatsuGroup, shinryou: ShinryouEx) {
    let s = this.map.get(group);
    if (!s) {
      s = [];
      this.map.set(group, s);
    }
    s.push(shinryou);
  }
}

// ---- conversion functions ----

function shinryouListToMeisaiItems(shinryouList: ShinryouEx[], at: string): MeisaiItem[] {
  const items: MeisaiItem[] = [];
  const houkatsuCollector = new HoukatsuCollector();
  shinryouList.forEach(s => {
    const houkatsu = s.master.houkatsukensa;
    if (isHoukatsuGroup(houkatsu)) {
      houkatsuCollector.add(houkatsu, s);
    } else {
      items.push({
        section: shinryouMasterToMeisaiSection(s.master),
        ten: parseInt(s.master.tensuuStore),
        label: s.master.name,
        count: 1,
      })
    }
  })
  const step = getHoukatsuStep(at);
  const houkatsuItems: MeisaiItem[] = Array.from(houkatsuCollector.map.entries()).map(([g, l]) => {
    let ten = houkatsuTenOf(g, l.length, step);
    if (ten === undefined) {
      ten = l.reduce((acc, ele) => acc + parseInt(ele.master.tensuuStore), 0);
    }
    return {
      section: "検査" as MeisaiSection,
      ten,
      label: l.map(s => s.master.name).join("、"),
      count: 1,
    }
  })
  items.push(...houkatsuItems);
  return items;
}

function conductShinryouListToMeisaiItems(conductShinryouList: ConductShinryouEx[]): MeisaiItem[] {
  return conductShinryouList.map(s => {
    return {
      section: "処置" as MeisaiSection,
      label: s.master.name,
      ten: parseInt(s.master.tensuuStore),
      count: 1,
    }
  })
}

function kizaiListToMeisaiItems(kizaiList: ConductKizaiEx[]): MeisaiItem[] {
  return kizaiList.map(kizai => {
    const kingaku = parseFloat(kizai.master.kingakuStore)
    return {
      section: "処置" as MeisaiSection,
      label: kizai.master.name,
      ten: kizaiKingakuToTen(kingaku * kizai.amount),
      count: 1,
    }
  })
}

function conductsToMeisaiItems(conducts: ConductEx[]): MeisaiItem[] {
  return conducts.flatMap(conduct => [
    ...conductShinryouListToMeisaiItems(conduct.shinryouList),
    ...kizaiListToMeisaiItems(conduct.kizaiList),
  ]);
}

export function visitToMeisaiItems(visit: VisitEx, at: string): MeisaiItem[] {
  return [
    ...shinryouListToMeisaiItems(visit.shinryouList, at),
    ...conductsToMeisaiItems(visit.conducts)
  ]
}

export function groupMeisaiItemsBySection(items: MeisaiItem[]): [MeisaiSection, MeisaiItem[]][] {
  const map: Map<MeisaiSection, MeisaiItem[]> = new Map();
  items.forEach(item => {
    const bind = map.get(item.section);
    if (bind) {
      bind.push(item);
    } else {
      map.set(item.section, [item]);
    }
  })
  return MeisaiSectionStrings.map(sec => {
    const bind = map.get(sec) ?? [];
    return [sec, bind];
  });
}

// ---- hoken helpers ----

function getHokenOfVisit(visit: VisitEx): Shahokokuho | Koukikourei | undefined {
  const hoken = visit.hoken;
  if (hoken.shahokokuho && hoken.koukikourei) {
    throw new Error("Multiple hoken");
  }
  return hoken.shahokokuho || hoken.koukikourei || undefined;
}

export function getFutanWari(hoken: Shahokokuho | Koukikourei, at: DateWrapperLike, birthdate: DateWrapperLike): number {
  return resolveFutanWari(hoken, () => isUnder6(birthdate, at));
}

// ---- stubs ----

function resolveTasuuGaitou(): boolean {
  return false;
}

function resolveMarucho(): number | undefined {
  return undefined;
}

// ---- kouhi context ----

function createKouhiContext(visits: VisitEx[]): KouhiContext {
  const ctx: KouhiContext = {};
  visits.forEach(visit => {
    const attr = visit.attributes as Record<string, unknown> | undefined;
    if (attr && attr.nanbyouGendogaku !== undefined) {
      ctx.nanbyouGendogaku = attr.nanbyouGendogaku as number;
    }
  })
  return ctx;
}

// ---- payment setting ----

export function createPaymentSetting(
  futanWari: number,
  rezeptYearMonth: { year: number, month: number },
  birthdate: { year: number, month: number, day: number },
  shotokuKubun: ShotokuKubunCode | undefined,
  isKoukikoureiFlag?: boolean,
): Partial<PaymentSetting> {
  const ym = rezeptYearMonth;
  const bd = birthdate;
  return {
    futanWari,
    isUnder70: isUnder70(ym.year, ym.month, bd.year, bd.month, bd.day),
    isBirthdayMonth75: isBirthday75(ym.year, ym.month, bd.year, bd.month, bd.day),
    shotokuKubun,
    isTasuuGaitou: resolveTasuuGaitou(),
    isNyuuin: false,
    marucho: resolveMarucho(),
    isKoukikourei: isKoukikoureiFlag,
  }
}

// ---- payer registries ----

export class HokenRegistry {
  registry: Map<string, Payer> = new Map();

  get(hoken: Shahokokuho | Koukikourei): Payer {
    let key: string;
    if (isShahokokuho(hoken)) {
      key = `s:${hoken.shahokokuhoId}`;
    } else {
      key = `k:${hoken.koukikoureiId}`;
    }
    let payer = this.registry.get(key);
    if (payer === undefined) {
      payer = mkHokenPayer();
      this.registry.set(key, payer);
    }
    return payer;
  }

  values(): Payer[] {
    return Array.from(this.registry.values());
  }
}

export class KouhiRegistry {
  registry: Map<number, Payer> = new Map();

  get(kouhi: Kouhi, ctx: KouhiContext): Payer {
    let payer = this.registry.get(kouhi.kouhiId);
    if (payer === undefined) {
      payer = resolveKouhiPayer(kouhi, ctx)
      this.registry.set(kouhi.kouhiId, payer);
    }
    return payer;
  }
}

class PayerRegistry {
  private registry: PayerSet[] = [];

  register(hoken: Payer, kouhiList: Payer[]) {
    function addKouhi(kouhiList: Payer[], kouhi: Payer) {
      if (!kouhiList.includes(kouhi)) {
        kouhiList.push(kouhi);
      }
    }
    const set = this.getSet(hoken);
    kouhiList.forEach(kouhi => addKouhi(set.kouhiList, kouhi));
  }

  getSet(hoken: Payer): PayerSet {
    for (const set of this.registry) {
      if (set.hoken === hoken) {
        return set;
      }
    }
    const set = { hoken, kouhiList: [] as Payer[] };
    this.registry.push(set);
    return set;
  }
}

interface PayerSet {
  hoken: Payer;
  kouhiList: Payer[];
}

function sortKouhiPayers(kouhiPayers: Payer[]) {
  function w(payer: Payer): number {
    const houbetsu = payer.getHoubetsuBangou();
    if (houbetsu === undefined) {
      throw new Error("Cannot find houbetsu bangou");
    }
    return getKouhiOrderWeight(houbetsu);
  }
  kouhiPayers.sort((a, b) => w(a) - w(b));
}

function mergePayers(payers: Payer[]): Payer[] {
  const list: Payer[] = [];
  payers.forEach(p => {
    if (!list.includes(p)) {
      list.push(p);
    }
  });
  return reorderPayers(list);
}

// ---- visit to items (for payment calc) ----

function visitToItems(
  visit: VisitEx,
  hokenRegistry: HokenRegistry,
  kouhiRegistry: KouhiRegistry,
  payerRegistry: PayerRegistry,
  at: string,
  kouhiContext: KouhiContext,
): [Payer[], MeisaiItem[]] {
  const hoken = visit.hoken.shahokokuho || visit.hoken.koukikourei;
  if (!hoken) {
    throw new Error("Missing hoken");
  }
  const hokenPayer = hokenRegistry.get(hoken);
  const kouhiPayers = visit.hoken.kouhiList.map(kouhi => {
    return kouhiRegistry.get(kouhi, kouhiContext)
  });
  sortKouhiPayers(kouhiPayers);
  payerRegistry.register(hokenPayer, kouhiPayers);
  return [[hokenPayer, ...kouhiPayers], visitToMeisaiItems(visit, at)];
}

// ---- core calc ----

function calcFutan(
  visits: VisitEx[],
  futanWari: number,
  at: string,
  birthday: string,
  shotokuKubun: ShotokuKubunCode | undefined,
): number {
  const hokenRegistry = new HokenRegistry();
  const kouhiRegistry = new KouhiRegistry();
  const payerRegistry = new PayerRegistry();
  const kouhiContext = createKouhiContext(visits);
  const itemsList: [Payer[], MeisaiItem[]][] = visits.map(visit => visitToItems(
    visit, hokenRegistry, kouhiRegistry,
    payerRegistry, at, kouhiContext
  ));
  const grouped: [Payer[], MeisaiItem[]][] = groupByGeneric<Payer[], [Payer[], MeisaiItem[]], MeisaiItem[]>(
    a => a[0], itemsList, eqArray,
    () => [], (acc, item) => [...acc, ...item[1]]
  );
  const calcs: [number, Payer[]][] = grouped.map(([payers, items]) => [
    totalTenOfMeisaiItems(items) * 10, payers
  ]);
  const ym = sqlDateToObject(at);
  const bd = sqlDateToObject(birthday);
  calcPayments(calcs,
    createPaymentSetting(futanWari, ym, bd, shotokuKubun)
  );
  const payers: Payer[] = mergePayers(calcs.flatMap(t => t[1]));
  return PayerObject.jikofutanOf(payers);
}

// ---- prev visits ----

function yearMonthOfVisitEx(visit: VisitEx): [number, number] {
  // const d = new Date(visit.visitedAt);
  // return [d.getFullYear(), d.getMonth() + 1];
  const d = DateWrapper.from(visit.visitedAt);
  return [d.getYear(), d.getMonth()];
}

async function getPrevVisits(current: VisitEx): Promise<VisitEx[]> {
  const [year, month] = yearMonthOfVisitEx(current);
  const patientId = current.patient.patientId;
  const currentShahokokuhoId = current.hoken.shahokokuho?.shahokokuhoId ?? 0;
  const currentKoukikoureiId = current.hoken.koukikourei?.koukikoureiId ?? 0;
  const monthVisitIds = await listVisitIdByPatientAndMonth(patientId, year, month);
  const prevVisitIds = monthVisitIds.filter(id => id < current.visitId);
  prevVisitIds.sort();
  const prevVisits: VisitEx[] = [];
  for (const prevVisitId of prevVisitIds) {
    const prevVisit = await getVisitEx(prevVisitId);
    const prevShahokokuhoId = prevVisit.hoken.shahokokuho?.shahokokuhoId ?? 0;
    const prevKoukikoureiId = prevVisit.hoken.koukikourei?.koukikoureiId ?? 0;
    if (prevShahokokuhoId === currentShahokokuhoId && prevKoukikoureiId === currentKoukikoureiId) {
      prevVisits.push(prevVisit);
    }
  }
  return prevVisits;
}

// ---- main entry ----

export async function calcRezeptMeisai(visitId: number): Promise<Meisai> {
  const current = await getVisitEx(visitId);
  const hoken = getHokenOfVisit(current);
  const at = current.visitedAt.substring(0, 10);
  if (hoken === undefined) {
    const items: MeisaiItem[] = visitToMeisaiItems(current, at);
    return { items, charge: items.reduce((acc, ele) => acc + ele.ten, 0) * 10, futanWari: 10 };
  } else {
    const futanWari = getFutanWari(hoken, current.visitedAt, current.patient.birthday);
    const birthday = current.patient.birthday;
    const currentItems: MeisaiItem[] = visitToMeisaiItems(current, at);
    const prevs = await getPrevVisits(current);
    const visits = [...prevs, current];
    const gendo = await resolveGendo(visits.map(v => v.visitId));
    const shotokuKubun = resolveShotokuKubun(hoken, gendo);
    const prevCharge = calcFutan(prevs, futanWari, at, birthday, shotokuKubun);
    const totalCharge = calcFutan(visits, futanWari, at, birthday, shotokuKubun);
    const charge = roundTo10(totalCharge - prevCharge);
    return {
      items: currentItems,
      futanWari,
      charge,
    };
  }
}
