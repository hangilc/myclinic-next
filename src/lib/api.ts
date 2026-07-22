import { patientSchema, type Patient } from "@/lib/models/patient";
import { visitSchema, type Visit } from "@/lib/models/visit";
import { wqueueSchema, type Wqueue } from "@/lib/models/wqueue";
import { wqueueFullSchema, type WqueueFull } from "@/lib/models/wqueue-full";
import {
  recentVisitFullSchema,
  type RecentVisitFull,
} from "@/lib/models/recent-visit-full";
import { appointSchema, type Appoint } from "@/lib/models/appoint";
import { appointTimeSchema, type AppointTime } from "@/lib/models/appoint-time";
import { chargeSchema, type Charge } from "@/lib/models/charge";
import { textSchema, type Text } from "@/lib/models/text";
import { visitExSchema, type VisitEx } from "@/lib/models/visit-ex";
import { shahokokuhoSchema, type Shahokokuho } from "@/lib/models/shahokokuho";
import { koukikoureiSchema, type Koukikourei } from "@/lib/models/koukikourei";
import { kouhiSchema, type Kouhi } from "@/lib/models/kouhi";
import { paymentSchema, type Payment } from "@/lib/models/payment";
import type { HokenIdSet } from "@/lib/models/hoken-id-set";
import { diseaseSchema, type Disease } from "@/lib/models/disease";
import { diseaseDataSchema, type DiseaseData } from "@/lib/models/disease-data";
import type { DiseaseEnterData } from "@/lib/models/disease-enter-data";
import { roujinSchema, type Roujin } from "@/lib/models/roujin";
import { conductSchema, type Conduct } from "@/lib/models/conduct";
import { conductExSchema, type ConductEx } from "@/lib/models/conduct-ex";
import { conductDrugSchema, type ConductDrug } from "@/lib/models/conduct-drug";
import { conductDrugExSchema, type ConductDrugEx } from "@/lib/models/conduct-drug-ex";
import { conductKizaiSchema, type ConductKizai } from "@/lib/models/conduct-kizai";
import { conductKizaiExSchema, type ConductKizaiEx } from "@/lib/models/conduct-kizai-ex";
import { conductShinryouSchema, type ConductShinryou } from "@/lib/models/conduct-shinryou";
import { conductShinryouExSchema, type ConductShinryouEx } from "@/lib/models/conduct-shinryou-ex";
import { shinryouSchema, type Shinryou } from "@/lib/models/shinryou";
import { shinryouExSchema, type ShinryouEx } from "@/lib/models/shinryou-ex";
import { iyakuhinMasterSchema, type IyakuhinMaster } from "@/lib/models/iyakuhin-master";
import { prescExampleSchema, type PrescExample } from "@/lib/models/presc-example";
import { kizaiMasterSchema, type KizaiMaster } from "@/lib/models/kizai-master";
import { shinryouMasterSchema, type ShinryouMaster } from "@/lib/models/shinryou-master";
import { byoumeiMasterSchema, type ByoumeiMaster } from "@/lib/models/byoumei-master";
import { shuushokugoMasterSchema, type ShuushokugoMaster } from "@/lib/models/shuushokugo-master";
import { hokenInfoSchema, type HokenInfo } from "@/lib/models/hoken-info";
import { clinicInfoSchema, type ClinicInfo } from "@/lib/models/clinic-info";
import { clinicOperationSchema, type ClinicOperation } from "@/lib/models/clinic-operation";
import { onshiSchema, type Onshi } from "@/lib/models/onshi";
import { type GazouLabel } from "@/lib/models/gazou-label";
import { usageMasterSchema, type UsageMaster } from "@/lib/models/usage-master";
import { dupPatientSchema, type DupPatient } from "@/lib/models/dup-patient";
import { DiseaseExample, diseaseExampleSchema } from "./models/disease-example";
import { FileInfo, fileInfoSchema } from "./models/file-info";
import { AppEvent, appEventSchema } from "./models/app-event";
import { DateWrapper, DateWrapperLike } from "./date-wrapper";
import { getIyakuhinMasterCache, setIyakuhinMasterCache } from "./iyakuhin-master-cache";
import { toHankaku } from "./zenkaku";

export type QueryParams = Record<string, string | number | boolean | undefined>;

// In the browser this stays relative; Node clients (e.g. mcp/server.ts) set
// MYCLINIC_API_BASE to reach the running app, e.g. "http://localhost:3200".
function apiBase(): string {
  if (typeof process !== "undefined" && process.env.MYCLINIC_API_BASE) {
    return process.env.MYCLINIC_API_BASE.replace(/\/$/, "");
  }
  return "";
}

function buildUrl(path: string, params?: QueryParams): string {
  const url = new URL(`/api/${path}`, "http://localhost");
  if (params) {
    Object.entries(params).forEach(([key, value]) => {
      if (value !== undefined) {
        url.searchParams.set(key, String(value));
      }
    });
  }
  return `${apiBase()}${url.pathname}${url.search}`;
}

function formatDateParam(date: Date): string {
  return new Intl.DateTimeFormat("sv-SE", {
    timeZone: "Asia/Tokyo",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(date);
}

function dateParam(at: string | Date): string {
  if (typeof at === "string") {
    const match = at.match(/^\d{4}-\d{2}-\d{2}/);
    if (match) {
      return match[0];
    }
    const parsed = new Date(at);
    if (!Number.isNaN(parsed.getTime())) {
      return formatDateParam(parsed);
    }
    return at;
  }
  return formatDateParam(at);
}

export async function apiGet<T = unknown>(
  path: string,
  params?: QueryParams,
): Promise<T> {
  const response = await fetch(buildUrl(path, params));
  if (!response.ok) {
    let detail = "";
    try { const body = await response.json(); detail = body?.error || JSON.stringify(body); } catch {}
    throw new Error(`GET ${path} failed: ${response.status}${detail ? " - " + detail : ""}`);
  }
  return await response.json();
}

export async function apiPost<T>(
  path: string,
  body: unknown,
  params?: QueryParams,
  init: RequestInit = {},
): Promise<T> {
  const isFormData = typeof FormData !== "undefined" && body instanceof FormData;
  const isBinary = body instanceof ArrayBuffer || body instanceof Blob;
  const response = await fetch(buildUrl(path, params), {
    method: "POST",
    body: isFormData || isBinary ? body : JSON.stringify(body),
    headers: isFormData || isBinary
      ? { ...(init.headers ?? {}) }
      : { "Content-Type": "application/json", ...(init.headers ?? {}) },
    ...init,
  });

  if (!response.ok) {
    throw new Error(`POST ${path} failed: ${response.status}`);
  }

  return (await response.json()) as T;
}

export function patientImageUrl(patientId: number, fileName: string): string {
  return buildUrl("patient-image", { "patient-id": patientId, "file-name": fileName });
}

export async function listConfigKey(): Promise<string[]> {
  const response = await apiGet("list-config-key");
  if (!Array.isArray(response)) return [];
  return response.flatMap((item) => (typeof item === "string" ? [item] : []));
}

export async function getConfig(name: string): Promise<unknown> {
  return apiGet("get-config", { name });
}

export async function setConfig<T = unknown>(
  name: string,
  value: T,
): Promise<void> {
  await apiPost("set-config", value, { name });
}

export async function searchPatient(text: string): Promise<Patient[]> {
  // If the input is all hankaku/zenkaku digits, normalize to hankaku so the
  // server treats it as a patient-id lookup.
  const trimmed = text.trim();
  const queryText = /^[0-9０-９]+$/.test(trimmed) ? toHankaku(trimmed) : text;
  const response = await apiGet("search-patient", { text: queryText });
  if (!Array.isArray(response)) {
    return [];
  }

  const [, list] = response as [unknown, unknown[] | undefined];
  const rawList = Array.isArray(list) ? list : response;
  return rawList.flatMap((item) => {
    const result = patientSchema.safeParse(item);
    return result.success ? [result.data] : [];
  });
}

export async function searchPatientByPhone(text: string): Promise<Patient[]> {
  const response = await apiGet("search-patient-by-phone", { text });
  if (!Array.isArray(response)) {
    return [];
  }

  return response.flatMap((item) => {
    const result = patientSchema.safeParse(item);
    return result.success ? [result.data] : [];
  });
}

export async function listAvailableShahokokuho(
  patientId: number,
  at: string | Date,
): Promise<Shahokokuho[]> {
  const response = await apiGet("list-available-shahokokuho", {
    "patient-id": patientId,
    at: dateParam(at),
  });
  if (!Array.isArray(response)) {
    return [];
  }
  return response.flatMap((item) => {
    const result = shahokokuhoSchema.safeParse(item);
    return result.success ? [result.data] : [];
  });
}

export async function listAvailableKoukikourei(
  patientId: number,
  at: string | Date,
): Promise<Koukikourei[]> {
  const response = await apiGet("list-available-koukikourei", {
    "patient-id": patientId,
    at: dateParam(at),
  });
  if (!Array.isArray(response)) {
    return [];
  }
  return response.flatMap((item) => {
    const result = koukikoureiSchema.safeParse(item);
    return result.success ? [result.data] : [];
  });
}

export async function listAvailableKouhi(
  patientId: number,
  at: string | Date,
): Promise<Kouhi[]> {
  const response = await apiGet("list-available-kouhi", {
    "patient-id": patientId,
    at: dateParam(at),
  });
  if (!Array.isArray(response)) {
    return [];
  }
  return response.flatMap((item) => {
    const result = kouhiSchema.safeParse(item);
    return result.success ? [result.data] : [];
  });
}

export async function updateHokenIds(
  visitId: number,
  hokenIdSet: HokenIdSet,
): Promise<boolean> {
  const response = await apiPost<unknown>("update-hoken-ids", hokenIdSet, {
    "visit-id": visitId,
  });
  return response === true;
}

export async function listWqueueFull(): Promise<WqueueFull[]> {
  const response = await apiGet("list-wqueue-full");
  if (!Array.isArray(response) || response.length < 4) {
    return [];
  }

  const wqueueList = response[1] as Wqueue[];
  const visitMap = response[2] as Record<string, Visit>;
  const patientMap = response[3] as Record<string, Patient>;

  return wqueueList
    .map((wqueue) => {
      const visit =
        visitMap[wqueue.visitId] ?? visitMap[String(wqueue.visitId)];
      if (!visit) {
        return null;
      }
      const patient =
        patientMap[visit.patientId] ?? patientMap[String(visit.patientId)];
      if (!patient) {
        return null;
      }
      const result = wqueueFullSchema.safeParse({ wqueue, visit, patient });
      return result.success ? result.data : null;
    })
    .filter((entry): entry is WqueueFull => entry !== null);
}

export async function listRecentVisitFull(
  offset: number,
  count: number,
): Promise<RecentVisitFull[]> {
  const response = await apiGet("list-recent-visit-full", {
    offset,
    count,
  });

  if (!Array.isArray(response)) {
    return [];
  }

  return response.flatMap((item) => {
    if (!Array.isArray(item) || item.length < 2) {
      return [];
    }

    const [visit, patient] = item as [unknown, unknown];
    const visitResult = visitSchema.safeParse(visit);
    const patientResult = patientSchema.safeParse(patient);
    if (!visitResult.success || !patientResult.success) {
      return [];
    }
    const result = recentVisitFullSchema.safeParse({
      visit: visitResult.data,
      patient: patientResult.data,
    });
    return result.success ? [result.data] : [];
  });
}

export async function listVisitIdByPatientReverse(
  patientId: number,
  offset: number,
  count: number,
): Promise<number[]> {
  const response = await apiGet("list-visit-id-by-patient-reverse", {
    "patient-id": patientId,
    offset,
    count,
  });

  if (!Array.isArray(response)) {
    return [];
  }

  return response.flatMap((item) => (typeof item === "number" ? [item] : []));
}

export async function batchGetVisitEx(visitIds: number[]): Promise<VisitEx[]> {
  const response = await apiPost<unknown>("batch-get-visit-ex", visitIds);
  if (!Array.isArray(response)) {
    throw new Error("batch-get-visit-ex: expected array response");
  }

  return response.map((item, index) => {
    const result = visitExSchema.safeParse(item);
    if (!result.success) {
      throw new Error(`batch-get-visit-ex: invalid VisitEx at index ${index}`);
    }
    return result.data;
  });
}

export async function getVisitEx(visitId: number): Promise<VisitEx> {
  const response = await apiGet("get-visit-ex", {
    "visit-id": visitId,
  });
  const result = visitExSchema.safeParse(response);
  if (!result.success) {
    throw new Error("get-visit-ex: invalid response");
  }
  return result.data;
}

export async function listVisitEx(
  patientId: number,
  offset: number,
  count: number,
): Promise<VisitEx[]> {
  const visitIds = await listVisitIdByPatientReverse(patientId, offset, count);
  const visits = await batchGetVisitEx(visitIds);

  visits.forEach((visit) => {
    visit.shinryouList.sort((sa, sb) => sa.shinryoucode - sb.shinryoucode);
  });

  return visits;
}

export async function listVisitByDate(date: Date | string): Promise<Visit[]> {
  const response = await apiGet("list-visit-by-date", {
    at: toDateParam(date),
  });

  if (!Array.isArray(response)) {
    return [];
  }

  return response.flatMap((item) => {
    const result = visitSchema.safeParse(item);
    return result.success ? [result.data] : [];
  });
}

export async function countVisitByPatient(patientId: number): Promise<number> {
  const response = await apiGet("count-visit-by-patient", {
    "patient-id": patientId,
  });
  return typeof response === "number" ? response : 0;
}

export async function batchGetPatient(
  patientIds: number[],
): Promise<Record<number, Patient>> {
  const response = await apiPost<unknown>("batch-get-patient", patientIds);
  if (!response || typeof response !== "object") {
    return {};
  }

  const entries = Object.entries(response as Record<string, unknown>);
  return entries.reduce<Record<number, Patient>>((acc, [key, value]) => {
    const id = Number(key);
    if (!Number.isNaN(id)) {
      const result = patientSchema.safeParse(value);
      if (result.success) {
        acc[id] = result.data;
      }
    }
    return acc;
  }, {});
}

export async function enterText(text: Text): Promise<Text> {
  const response = await apiPost<unknown>("enter-text", text);
  const result = textSchema.safeParse(response);
  if (!result.success) {
    throw new Error("enter-text: invalid response");
  }
  return result.data;
}

function toDateParam(date: Date | string): string {
  if (typeof date === "string") {
    return date;
  }
  return DateWrapper.fromDate(date).asSqlDate();
}

export async function listAppoints(
  date: Date | string,
): Promise<Array<{ appointTime: AppointTime; appoints: Appoint[] }>> {
  const response = await apiGet("list-appoint-time-filled", {
    date: toDateParam(date),
  });

  if (!Array.isArray(response)) {
    return [];
  }

  const payload =
    response.length === 2 && Array.isArray(response[1])
      ? response[1]
      : response;

  return payload.flatMap((item) => {
    if (!Array.isArray(item) || item.length < 2) {
      return [];
    }

    const [appointTime, appoints] = item as [unknown, unknown];
    const timeResult = appointTimeSchema.safeParse(appointTime);
    if (!timeResult.success || !Array.isArray(appoints)) {
      return [];
    }

    const parsedAppoints = appoints.flatMap((appoint) => {
      const result = appointSchema.safeParse(appoint);
      return result.success ? [result.data] : [];
    });

    return [{ appointTime: timeResult.data, appoints: parsedAppoints }];
  });
}

/* Route compatibility wrappers */

export async function addAppointTime(appointTime: AppointTime): Promise<boolean> {
  const response = await apiPost<unknown>("add-appoint-time", appointTime);
  return response === true;
}

export async function appointHistoryAt(appointTimeId: number): Promise<AppEvent[]> {
  const data = await apiGet("appoint-history-at", {
    "appoint-time-id": appointTimeId,
  });
  return appEventSchema.array().parse(data);
}

export function batchCountHokenUsage(
  shahokokuhoIds: number[],
  koukikoureiIds: number[],
  roujinIds: number[],
  kouhiIds: number[],
): Promise<
  [
    Record<number, number>,
    Record<number, number>,
    Record<number, number>,
    Record<number, number>,
  ]
> {
  return apiPost<
    [
      Record<number, number>,
      Record<number, number>,
      Record<number, number>,
      Record<number, number>,
    ]
  >("batch-count-hoken-usage", [
    shahokokuhoIds,
    koukikoureiIds,
    roujinIds,
    kouhiIds,
  ]);
}

export async function batchEnterOrUpdateHoken(
  shahokokuhoList: Shahokokuho[],
  koukikoureiList: Koukikourei[],
): Promise<[Shahokokuho[], Koukikourei[]]> {
  const response = await apiPost<unknown>(
    "batch-enter-or-update-hoken",
    { shahokokuhoList, koukikoureiList },
  );
  if (!Array.isArray(response) || response.length < 2) {
    return [[], []];
  }
  const [rawShahokokuho, rawKoukikourei] = response;
  const shahokokuhoResult = Array.isArray(rawShahokokuho)
    ? rawShahokokuho.flatMap((item) => {
        const result = shahokokuhoSchema.safeParse(item);
        return result.success ? [result.data] : [];
      })
    : [];
  const koukikoureiResult = Array.isArray(rawKoukikourei)
    ? rawKoukikourei.flatMap((item) => {
        const result = koukikoureiSchema.safeParse(item);
        return result.success ? [result.data] : [];
      })
    : [];
  return [shahokokuhoResult, koukikoureiResult];
}

export function batchEnterShinryou(
  visitId: number,
  shinryoucodes: number[],
): Promise<number[]>;
export function batchEnterShinryou(
  shinryoucodes: number[],
  params?: QueryParams,
): Promise<number[]>;
export function batchEnterShinryou(
  visitIdOrCodes: number | number[],
  shinryoucodesOrParams?: number[] | QueryParams,
): Promise<number[]> {
  if (typeof visitIdOrCodes === "number") {
    return apiPost<number[]>("batch-enter-shinryou", shinryoucodesOrParams, {
      "visit-id": visitIdOrCodes,
    });
  }
  return apiPost<number[]>(
    "batch-enter-shinryou",
    visitIdOrCodes,
    shinryoucodesOrParams as QueryParams | undefined,
  );
}

export function batchEnterShinryouConduct(req: unknown): Promise<[number[], number[]]> {
  return apiPost<[number[], number[]]>("batch-enter-shinryou-conduct", req);
}

export async function batchGetChargePayment(
  visitIds: number[],
): Promise<[number, Charge | null, Payment | null][]> {
  const response = await apiPost<unknown>(
    "batch-get-charge-payment",
    visitIds,
  );
  if (!Array.isArray(response)) return [];
  return response.flatMap((item) => {
    if (!Array.isArray(item) || item.length < 3) return [];
    const visitId = typeof item[0] === "number" ? item[0] : null;
    if (visitId === null) return [];
    const chargeResult = item[1] === null ? null : chargeSchema.safeParse(item[1]);
    const paymentResult = item[2] === null ? null : paymentSchema.safeParse(item[2]);
    const charge = chargeResult === null ? null : (chargeResult.success ? chargeResult.data : null);
    const payment = paymentResult === null ? null : (paymentResult.success ? paymentResult.data : null);
    return [[visitId, charge, payment] as [number, Charge | null, Payment | null]];
  });
}

export async function batchGetVisit(visitIds: number[]): Promise<Record<number, Visit>> {
  const response = await apiPost<unknown>("batch-get-visit", visitIds);
  if (!response || typeof response !== "object") {
    return {};
  }
  const entries = Object.entries(response as Record<string, unknown>);
  return entries.reduce<Record<number, Visit>>((acc, [key, value]) => {
    const id = Number(key);
    if (!Number.isNaN(id)) {
      const result = visitSchema.safeParse(value);
      if (result.success) {
        acc[id] = result.data;
      }
    }
    return acc;
  }, {});
}

export async function batchProbeOnshi(visitIds: number[]): Promise<number[]> {
  const response = await apiPost<unknown>("batch-probe-onshi", visitIds);
  if (!Array.isArray(response)) return [];
  return response.flatMap((item) => (typeof item === "number" ? [item] : []));
}

export async function batchResolveClinicOperations(
  dates: Array<Date | string>,
): Promise<Record<string, ClinicOperation>> {
  const response = await apiPost<unknown>(
    "batch-resolve-clinic-operations",
    dates.map((d) => dateParam(d)),
  );
  const result: Record<string, ClinicOperation> = {};
  if (response && typeof response === "object") {
    for (const [key, value] of Object.entries(response as Record<string, unknown>)) {
      const parsed = clinicOperationSchema.safeParse(value);
      if (parsed.success) {
        result[key] = parsed.data;
      }
    }
  }
  return result;
}

export async function cancelAppoint(appointId: number): Promise<boolean> {
  const response = await apiPost("cancel-appoint", null, { "appoint-id": appointId });
  return response === true;
}

export async function changeWqueueState(
  visitId: number,
  wqueueState: number,
): Promise<Wqueue> {
  // POST (not GET): this mutates, and browsers transparently retry idempotent
  // GETs on a churned keep-alive connection, which double-delivered this write.
  const response = await apiPost("change-wqueue-state", null, {
    "visit-id": visitId,
    "wqueue-state": wqueueState,
  });
  const result = wqueueSchema.safeParse(response);
  if (!result.success) {
    throw new Error("change-wqueue-state: invalid response");
  }
  return result.data;
}

export async function clearOnshi(visitId: number): Promise<boolean> {
  const response = await apiPost("clear-onshi", null, { "visit-id": visitId });
  return response === true;
}

export async function concatPdfFiles(files: string[], outFile: string): Promise<boolean> {
  const response = await apiPost<unknown>("concat-pdf-files", files, { "out-file": outFile });
  return response === true;
}

export async function countKouhiUsage(kouhiId: number): Promise<number> {
  const response = await apiGet("count-kouhi-usage", { "kouhi-id": kouhiId });
  return typeof response === "number" ? response : 0;
}

export async function countKouhiUsageAfter(kouhiId: number, date: string | Date): Promise<number> {
  const response = await apiGet("count-kouhi-usage-after", { "kouhi-id": kouhiId, date: dateParam(date) });
  return typeof response === "number" ? response : 0;
}

export async function countKouhiUsageBefore(kouhiId: number, date: string | Date): Promise<number> {
  const response = await apiGet("count-kouhi-usage-before", { "kouhi-id": kouhiId, date: dateParam(date) });
  return typeof response === "number" ? response : 0;
}

export async function countKoukikoureiUsage(koukikoureiId: number): Promise<number> {
  const response = await apiGet("count-koukikourei-usage", { "koukikourei-id": koukikoureiId });
  return typeof response === "number" ? response : 0;
}

export async function countKoukikoureiUsageAfter(koukikoureiId: number, date: string | Date): Promise<number> {
  const response = await apiGet("count-koukikourei-usage-after", { "koukikourei-id": koukikoureiId, date: dateParam(date) });
  return typeof response === "number" ? response : 0;
}

export async function countKoukikoureiUsageBefore(koukikoureiId: number, date: string | Date): Promise<number> {
  const response = await apiGet("count-koukikourei-usage-before", { "koukikourei-id": koukikoureiId, date: dateParam(date) });
  return typeof response === "number" ? response : 0;
}

export async function countSearchTextForPatient(text: string, patientId: number): Promise<number> {
  const response = await apiGet("count-search-text-for-patient", { text, "patient-id": patientId });
  return typeof response === "number" ? response : 0;
}

export async function countSearchTextGlobally(text: string): Promise<number> {
  const response = await apiGet("count-search-text-globally", { text });
  return typeof response === "number" ? response : 0;
}

export async function countShahokokuhoUsage(shahokokuhoId: number): Promise<number> {
  const response = await apiGet("count-shahokokuho-usage", { "shahokokuho-id": shahokokuhoId });
  return typeof response === "number" ? response : 0;
}

export async function countShahokokuhoUsageAfter(shahokokuhoId: number, date: string | Date): Promise<number> {
  const response = await apiGet("count-shahokokuho-usage-after", { "shahokokuho-id": shahokokuhoId, date: dateParam(date) });
  return typeof response === "number" ? response : 0;
}

export async function countShahokokuhoUsageBefore(shahokokuhoId: number, date: string | Date): Promise<number> {
  const response = await apiGet("count-shahokokuho-usage-before", { "shahokokuho-id": shahokokuhoId, date: dateParam(date) });
  return typeof response === "number" ? response : 0;
}

export function createMultiPagePdfFile(opsList: unknown[][], paperSize: string, fileName: string): Promise<void> {
  return apiPost<void>("create-multi-page-pdf-file", opsList, { "paper-size": paperSize, "file-name": fileName });
}

export async function createPdfFile(ops: unknown[], paperSize: string, fileName: string): Promise<boolean> {
  const response = await apiPost<unknown>("create-pdf-file", ops, { "paper-size": paperSize, "file-name": fileName });
  return response === true;
}

export async function decodeBase64ToFile(fileName: string, base64: string): Promise<boolean> {
  const response = await fetch(buildUrl("decode-base64-to-file", { "file-name": fileName }), {
    method: "POST",
    body: base64,
    headers: { "Content-Type": "text/plain" },
  });
  if (!response.ok) {
    throw new Error(`POST decode-base64-to-file failed: ${response.status}`);
  }
  return (await response.json()) === true;
}

export async function deletePatientImage(patientId: number, fileName: string): Promise<boolean> {
  const response = await apiPost("delete-patient-image", null, { "patient-id": patientId, "file-name": fileName });
  return response === true;
}

export async function deletePortalTmpFile(fileName: string): Promise<boolean> {
  const response = await apiPost("delete-portal-tmp-file", null, { "file-name": fileName });
  return response === true;
}

export async function dictGet(key: string): Promise<string> {
  const response = await apiGet("dict-get", { key });
  return typeof response === "string" ? response : "";
}

export async function dictSet(key: string, value: string): Promise<boolean> {
  const response = await apiPost("dict-set", null, { key, value });
  return response === true;
}

export async function findAvailableKoukikourei(patientId: number, at: string | Date): Promise<Koukikourei | null> {
  const response = await apiGet("find-available-koukikourei", { "patient-id": patientId, at: dateParam(at) });
  if (response === null) return null;
  const result = koukikoureiSchema.safeParse(response);
  return result.success ? result.data : null;
}

export async function findAvailableRoujin(patientId: number, at: string | Date): Promise<Roujin | null> {
  const response = await apiGet("find-available-roujin", { "patient-id": patientId, at: dateParam(at) });
  if (response === null) return null;
  const result = roujinSchema.safeParse(response);
  return result.success ? result.data : null;
}

export async function findAvailableShahokokuho(patientId: number, at: string | Date): Promise<Shahokokuho | null> {
  const response = await apiGet("find-available-shahokokuho", { "patient-id": patientId, at: dateParam(at) });
  if (response === null) return null;
  const result = shahokokuhoSchema.safeParse(response);
  return result.success ? result.data : null;
}

export async function findIyakuhinMasterByName(name: string, at: string | Date): Promise<IyakuhinMaster | null> {
  const response = await apiGet("find-iyakuhin-master-by-name", { name, at: dateParam(at) });
  if (response === null) return null;
  const result = iyakuhinMasterSchema.safeParse(response);
  return result.success ? result.data : null;
}

export async function finishCashier(payment: Payment): Promise<boolean> {
  const response = await apiPost<unknown>("finish-cashier", payment);
  return response === true;
}

export async function getClinicInfo(): Promise<ClinicInfo> {
  const response = await apiGet("get-clinic-info");
  const result = clinicInfoSchema.safeParse(response);
  if (!result.success) {
    throw new Error("get-clinic-info: invalid response");
  }
  return result.data;
}

export async function getHokenInfoForVisit(visitId: number): Promise<HokenInfo> {
  const response = await apiGet("get-hoken-info-for-visit", { "visit-id": visitId });
  const result = hokenInfoSchema.safeParse(response);
  if (!result.success) {
    throw new Error("get-hoken-info-for-visit: invalid response");
  }
  return result.data;
}

export async function getIyakuhinMaster(iyakuhincode: number, at: string): Promise<IyakuhinMaster> {
  if( iyakuhincode === 0 ){
    console.trace();
  }
  const cached = getIyakuhinMasterCache(iyakuhincode, at);
  if( cached ){
    return cached;
  }
  const response = await apiGet("get-iyakuhin-master", { iyakuhincode, at });
  const result = iyakuhinMasterSchema.safeParse(response);
  if (!result.success) {
    throw new Error("get-iyakuhin-master: invalid response");
  }
  if( result.data.validUpto === "0000-00-00"){
    setIyakuhinMasterCache(iyakuhincode, result.data);
  }
  return result.data;
}

export async function getKizaiMaster(kizaicode: number, at: string | Date): Promise<KizaiMaster> {
  const response = await apiGet("get-kizai-master", { kizaicode, at: dateParam(at) });
  const result = kizaiMasterSchema.safeParse(response);
  if (!result.success) {
    throw new Error("get-kizai-master: invalid response");
  }
  return result.data;
}

export async function getOnshi(visitId: number): Promise<Onshi> {
  const response = await apiGet("get-onshi", { "visit-id": visitId });
  const result = onshiSchema.safeParse(response);
  if (!result.success) {
    throw new Error("get-onshi: invalid response");
  }
  return result.data;
}

export async function findOnshi(visitId: number): Promise<Onshi | null> {
  const response = await apiGet("find-onshi", { "visit-id": visitId });
  if (response === null) return null;
  const result = onshiSchema.safeParse(response);
  return result.success ? result.data : null;
}

export async function getPatientHoken(patientId: number, at: string | Date): Promise<[Shahokokuho[], Koukikourei[], Roujin[], Kouhi[]]> {
  const response = await apiGet("get-patient-hoken", { "patient-id": patientId, at: dateParam(at) });
  if (!Array.isArray(response) || response.length < 6) {
    return [[], [], [], []];
  }
  const [, , rawShahokokuho, rawKoukikourei, rawRoujin, rawKouhi] = response;
  const shahokokuhoList = Array.isArray(rawShahokokuho)
    ? rawShahokokuho.flatMap((item) => {
        const result = shahokokuhoSchema.safeParse(item);
        return result.success ? [result.data] : [];
      })
    : [];
  const koukikoureiList = Array.isArray(rawKoukikourei)
    ? rawKoukikourei.flatMap((item) => {
        const result = koukikoureiSchema.safeParse(item);
        return result.success ? [result.data] : [];
      })
    : [];
  const roujinList = Array.isArray(rawRoujin)
    ? rawRoujin.flatMap((item) => {
        const result = roujinSchema.safeParse(item);
        return result.success ? [result.data] : [];
      })
    : [];
  const kouhiList = Array.isArray(rawKouhi)
    ? rawKouhi.flatMap((item) => {
        const result = kouhiSchema.safeParse(item);
        return result.success ? [result.data] : [];
      })
    : [];
  return [shahokokuhoList, koukikoureiList, roujinList, kouhiList];
}

export async function getShinryouKensa(): Promise<Record<string, string[]>> {
  const response = await apiGet("get-shinryou-kensa");
  const result: Record<string, string[]> = {};
  if (response != null && typeof response === "object" && !Array.isArray(response)) {
    for (const [key, value] of Object.entries(response)) {
      if (Array.isArray(value) && value.every((v) => typeof v === "string")) {
        result[key] = value;
      }
    }
  }
  return result;
}

export async function getShujiiMasterText(patientId: number): Promise<string> {
  const response = await fetch(buildUrl("get-shujii-master-text", { "patient-id": patientId }));
  if (!response.ok) {
    throw new Error(`get-shujii-master-text failed: ${response.status}`);
  }
  return await response.text();
}

export async function getUsageMaster(code: string): Promise<UsageMaster> {
  const response = await apiGet("get-usage-master", { code });
  const result = usageMasterSchema.safeParse(response);
  if (!result.success) {
    throw new Error("get-usage-master: invalid response");
  }
  return result.data;
}

export async function getWebphoneToken(): Promise<string> {
  const response = await apiGet("get-webphone-token");
  return typeof response === "string" ? response : "";
}

export async function getYJCodeByName(name: string): Promise<string | undefined> {
  const response = await apiGet("get-yj-code-by-name", { name });
  return typeof response === "string" ? response : undefined;
}

export async function hotlineBeep(recipient: string): Promise<boolean> {
  const response = await apiGet("hotline-beep", { recipient });
  return response === true;
}

export async function kouhiUsage(kouhiId: number): Promise<Visit[]> {
  const response = await apiGet("kouhi-usage", { "kouhi-id": kouhiId });
  if (!Array.isArray(response)) return [];
  return response.flatMap((item) => {
    const result = visitSchema.safeParse(item);
    return result.success ? [result.data] : [];
  });
}

export async function kouhiUsageSince(kouhiId: number, date: string | Date): Promise<Visit[]> {
  const response = await apiGet("kouhi-usage-since", { "kouhi-id": kouhiId, date: dateParam(date) });
  if (!Array.isArray(response)) return [];
  return response.flatMap((item) => {
    const result = visitSchema.safeParse(item);
    return result.success ? [result.data] : [];
  });
}

export async function koukikoureiUsage(koukikoureiId: number): Promise<Visit[]> {
  const response = await apiGet("koukikourei-usage", { "koukikourei-id": koukikoureiId });
  if (!Array.isArray(response)) return [];
  return response.flatMap((item) => {
    const result = visitSchema.safeParse(item);
    return result.success ? [result.data] : [];
  });
}

export async function koukikoureiUsageSince(koukikoureiId: number, date: string | Date): Promise<Visit[]> {
  const response = await apiGet("koukikourei-usage-since", { "koukikourei-id": koukikoureiId, date: dateParam(date) });
  if (!Array.isArray(response)) return [];
  return response.flatMap((item) => {
    const result = visitSchema.safeParse(item);
    return result.success ? [result.data] : [];
  });
}

export async function listAllHoken(patientId: number): Promise<[Shahokokuho[], Koukikourei[], Roujin[], Kouhi[]]> {
  const response = await apiGet("list-all-hoken", { "patient-id": patientId });
  if (!Array.isArray(response) || response.length < 4) {
    return [[], [], [], []];
  }
  const [rawShahokokuho, rawKoukikourei, rawRoujin, rawKouhi] = response;
  const shahokokuhoList = Array.isArray(rawShahokokuho)
    ? rawShahokokuho.flatMap((item) => {
        const result = shahokokuhoSchema.safeParse(item);
        return result.success ? [result.data] : [];
      })
    : [];
  const koukikoureiList = Array.isArray(rawKoukikourei)
    ? rawKoukikourei.flatMap((item) => {
        const result = koukikoureiSchema.safeParse(item);
        return result.success ? [result.data] : [];
      })
    : [];
  const roujinList = Array.isArray(rawRoujin)
    ? rawRoujin.flatMap((item) => {
        const result = roujinSchema.safeParse(item);
        return result.success ? [result.data] : [];
      })
    : [];
  const kouhiList = Array.isArray(rawKouhi)
    ? rawKouhi.flatMap((item) => {
        const result = kouhiSchema.safeParse(item);
        return result.success ? [result.data] : [];
      })
    : [];
  return [shahokokuhoList, koukikoureiList, roujinList, kouhiList];
}

export async function listAppEventSince(fromEventId: number): Promise<AppEvent[]> {
  const data = await apiGet("list-app-event-since", { from: fromEventId });
  return appEventSchema.array().parse(data);
}

export async function listAppointEvents(limit: number, offset: number): Promise<AppEvent[]> {
  const data = await apiGet("list-appoint-events", { limit, offset });
  return appEventSchema.array().parse(data);
}

export async function listDiseaseExample(): Promise<DiseaseExample[]> {
  const data = await apiGet("list-disease-example");
  return diseaseExampleSchema.array().parse(data);
}

export async function listMishuuForPatient(patientId: number, nVisits: number): Promise<[Visit, Charge][]> {
  const response = await apiGet("list-mishuu-for-patient", { "patient-id": patientId, "n-visits": nVisits });
  if (!Array.isArray(response)) return [];
  return response.flatMap((item) => {
    if (!Array.isArray(item) || item.length < 2) return [];
    const visitResult = visitSchema.safeParse(item[0]);
    const chargeResult = chargeSchema.safeParse(item[1]);
    if (!visitResult.success || !chargeResult.success) return [];
    return [[visitResult.data, chargeResult.data] as [Visit, Charge]];
  });
}

export async function listPatientByOnshiName(text: string): Promise<Patient[]> {
  const response = await apiGet("list-patient-by-onshi-name", { text });
  if (!Array.isArray(response)) return [];
  return response.flatMap((item) => {
    const result = patientSchema.safeParse(item);
    return result.success ? [result.data] : [];
  });
}

export async function listPatientByBirthday(birthday: string): Promise<Patient[]> {
  const response = await apiGet("list-patient-by-birthday", { birthday });
  if (!Array.isArray(response)) return [];
  return response.flatMap((item) => {
    const result = patientSchema.safeParse(item);
    return result.success ? [result.data] : [];
  });
}

export async function listPatientImage(patientId: number): Promise<FileInfo[]> {
  const data = await apiGet("list-patient-image", { "patient-id": patientId });
  return fileInfoSchema.array().parse(data);
}

export async function listPrescForPatient(patientId: number, limit: number, offset: number): Promise<[Text, Visit][]> {
  const response = await apiGet("list-presc-for-patient", { "patient-id": patientId, limit, offset });
  if (!Array.isArray(response)) return [];
  return response.flatMap((item) => {
    if (!Array.isArray(item) || item.length < 2) return [];
    const textResult = textSchema.safeParse(item[0]);
    const visitResult = visitSchema.safeParse(item[1]);
    if (!textResult.success || !visitResult.success) return [];
    return [[textResult.data, visitResult.data] as [Text, Visit]];
  });
}

export async function listRecentVisit(offset: number, count: number): Promise<Visit[]> {
  const response = await apiGet("list-recent-visit", { offset, count });
  if (!Array.isArray(response)) return [];
  return response.flatMap((item) => {
    const result = visitSchema.safeParse(item);
    return result.success ? [result.data] : [];
  });
}

export async function listTodaysHotline(): Promise<AppEvent[]> {
  const data = await apiGet("list-todays-hotline");
  return appEventSchema.array().parse(data);
}

export async function listVisitByMonth(year: number, month: number): Promise<Visit[]> {
  const response = await apiGet("list-visit-by-month", { year, month });
  if (!Array.isArray(response)) return [];
  return response.flatMap((item) => {
    const result = visitSchema.safeParse(item);
    return result.success ? [result.data] : [];
  });
}

export async function newKoukikourei(koukikourei: Koukikourei): Promise<Koukikourei> {
  const response = await apiPost<unknown>("new-koukikourei", koukikourei);
  const result = koukikoureiSchema.safeParse(response);
  if (!result.success) {
    throw new Error("new-koukikourei: invalid response");
  }
  return result.data;
}

export async function newShahokokuho(shahokokuho: Shahokokuho): Promise<Shahokokuho> {
  const response = await apiPost<unknown>("new-shahokokuho", shahokokuho);
  const result = shahokokuhoSchema.safeParse(response);
  if (!result.success) {
    throw new Error("new-shahokokuho: invalid response");
  }
  return result.data;
}

export async function postHotline(hotline: { sender: string; recipient: string; message: string }): Promise<boolean> {
  const response = await apiPost<unknown>("post-hotline", hotline);
  return response === true;
}

export async function renamePatientImage(patientId: number, src: string, dst: string): Promise<boolean> {
  // POST (not GET): renaming a file is a mutation; a prefetched/retried GET
  // would move it unexpectedly.
  const response = await apiPost("rename-patient-image", null, { "patient-id": patientId, src, dst });
  return response === true;
}

export async function resolveKizaicode(kizaicode: number, at: string | Date): Promise<number | null> {
  const response = await apiGet("resolve-kizaicode", { kizaicode, at: dateParam(at) });
  return typeof response === "number" ? response : null;
}

export async function resolveKizaicodeByName(name: string, at: string | Date): Promise<number | null> {
  const response = await apiGet("resolve-kizaicode-by-name", { name, at: dateParam(at) });
  return typeof response === "number" ? response : null;
}

export async function resolveShinryoucode(shinryoucode: number, at: string | Date): Promise<number | null> {
  const response = await apiGet("resolve-shinryoucode", { shinryoucode, at: dateParam(at) });
  return typeof response === "number" ? response : null;
}

export async function resolveShinryoucodeByName(name: string, at: string | Date): Promise<number | null> {
  const response = await apiGet("resolve-shinryoucode-by-name", { name, at: dateParam(at) });
  return typeof response === "number" ? response : null;
}

export async function resolveIyakuhincodeByName(name: string, at: string | Date): Promise<number | null> {
  const response = await apiGet("resolve-iyakuhincode-by-name", { name, at: dateParam(at) });
  return typeof response === "number" ? response : null;
}

export async function savePatientImage(patientId: number, fileName: string, data: ArrayBuffer): Promise<boolean> {
  const response = await apiPost<unknown>("save-patient-image", data, { "patient-id": patientId, "file-name": fileName });
  return response === true;
}

export async function saveShujiiMasterText(patientId: number, text: string): Promise<void> {
  const response = await fetch(buildUrl("save-shujii-master-text", { "patient-id": patientId }), {
    method: "POST",
    body: text,
    headers: { "Content-Type": "text/plain; charset=utf-8" },
  });
  if (!response.ok) {
    throw new Error(`save-shujii-master-text failed: ${response.status}`);
  }
}

export async function searchAppointByPatientId(patientId: number): Promise<[Appoint, AppointTime][]> {
  const response = await apiGet("search-appoint-by-patient-id", { "patient-id": patientId });
  if (!Array.isArray(response)) return [];
  return response.flatMap((item) => {
    if (!Array.isArray(item) || item.length < 2) return [];
    const appointResult = appointSchema.safeParse(item[0]);
    const timeResult = appointTimeSchema.safeParse(item[1]);
    if (!appointResult.success || !timeResult.success) return [];
    return [[appointResult.data, timeResult.data] as [Appoint, AppointTime]];
  });
}

export async function searchByoumeiMaster(text: string, at: string | Date): Promise<ByoumeiMaster[]> {
  const response = await apiGet("search-byoumei-master", { text, at: dateParam(at) });
  if (!Array.isArray(response)) return [];
  return response.flatMap((item) => {
    const result = byoumeiMasterSchema.safeParse(item);
    return result.success ? [result.data] : [];
  });
}

export async function searchDupPatient(): Promise<DupPatient[]> {
  const response = await apiGet("search-dup-patient");
  if (!Array.isArray(response)) return [];
  return response.flatMap((item) => {
    const result = dupPatientSchema.safeParse(item);
    return result.success ? [result.data] : [];
  });
}

export async function searchIyakuhinMaster(text: string, at: string | Date): Promise<IyakuhinMaster[]> {
  const response = await apiGet("search-iyakuhin-master", { text, at: dateParam(at) });
  if (!Array.isArray(response)) return [];
  return response.flatMap((item) => {
    const result = iyakuhinMasterSchema.safeParse(item);
    return result.success ? [result.data] : [];
  });
}

export async function searchKizaiMaster(text: string, at: string | Date): Promise<KizaiMaster[]> {
  const response = await apiGet("search-kizai-master", { text, at: dateParam(at) });
  if (!Array.isArray(response)) return [];
  return response.flatMap((item) => {
    const result = kizaiMasterSchema.safeParse(item);
    return result.success ? [result.data] : [];
  });
}

export async function searchShinryouMaster(text: string, at: string | Date): Promise<ShinryouMaster[]> {
  const response = await apiGet("search-shinryou-master", { text, at: dateParam(at) });
  if (!Array.isArray(response)) return [];
  return response.flatMap((item) => {
    const result = shinryouMasterSchema.safeParse(item);
    return result.success ? [result.data] : [];
  });
}

export async function searchPrescExampleFull(text: string): Promise<[PrescExample, IyakuhinMaster][]> {
  const response = await apiGet("search-presc-example-full", { text });
  if (!Array.isArray(response)) return [];
  return response.flatMap((item) => {
    if (!Array.isArray(item) || item.length < 2) return [];
    const exResult = prescExampleSchema.safeParse(item[0]);
    const masterResult = iyakuhinMasterSchema.safeParse(item[1]);
    if (!exResult.success || !masterResult.success) return [];
    return [[exResult.data, masterResult.data] as [PrescExample, IyakuhinMaster]];
  });
}

export async function searchShohouSample(text: string): Promise<string[]> {
  const response = await apiGet("search-shohou-sample", { text });
  if (!Array.isArray(response)) return [];
  return response.flatMap((item) => (typeof item === "string" ? [item] : []));
}

export async function searchShuushokugoMaster(text: string, at: string | Date): Promise<ShuushokugoMaster[]> {
  const response = await apiGet("search-shuushokugo-master", { text, at: dateParam(at) });
  if (!Array.isArray(response)) return [];
  return response.flatMap((item) => {
    const result = shuushokugoMasterSchema.safeParse(item);
    return result.success ? [result.data] : [];
  });
}

export async function searchTextForPatient(text: string, patientId: number, limit: number, offset: number): Promise<[Text, Visit][]> {
  const response = await apiGet("search-text-for-patient", { text, "patient-id": patientId, limit, offset });
  if (!Array.isArray(response)) return [];
  return response.flatMap((item) => {
    if (!Array.isArray(item) || item.length < 2) return [];
    const textResult = textSchema.safeParse(item[0]);
    const visitResult = visitSchema.safeParse(item[1]);
    if (!textResult.success || !visitResult.success) return [];
    return [[textResult.data, visitResult.data] as [Text, Visit]];
  });
}

export interface PrescTextEntry {
  text: Text;
  visitedAt: string;
}

export async function listPrescTextForPatient(patientId: number): Promise<PrescTextEntry[]> {
  const response = await apiGet("list-presc-text-for-patient", { "patient-id": patientId });
  if (!Array.isArray(response)) return [];
  return response.flatMap((item: unknown) => {
    if (typeof item !== "object" || item === null) return [];
    const obj = item as Record<string, unknown>;
    const textResult = textSchema.safeParse(obj.text);
    if (!textResult.success) return [];
    return [{ text: textResult.data, visitedAt: String(obj.visitedAt ?? "") }];
  });
}

export async function sendmail(mail: { to: string; from: string; subject: string; content: string }): Promise<boolean> {
  const res = await fetch(buildUrl("sendmail"), {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(mail),
  });
  if (!res.ok) {
    const body = await res.json().catch(() => null);
    throw new Error(body?.error ?? `sendmail failed: ${res.status}`);
  }
  return (await res.json()) === true;
}

export async function searchTextGlobally(text: string, limit: number, offset: number): Promise<[Text, Visit, Patient][]> {
  const response = await apiGet("search-text-globally", { text, limit, offset });
  if (!Array.isArray(response)) return [];
  return response.flatMap((item) => {
    if (!Array.isArray(item) || item.length < 3) return [];
    const textResult = textSchema.safeParse(item[0]);
    const visitResult = visitSchema.safeParse(item[1]);
    const patientResult = patientSchema.safeParse(item[2]);
    if (!textResult.success || !visitResult.success || !patientResult.success) return [];
    return [[textResult.data, visitResult.data, patientResult.data] as [Text, Visit, Patient]];
  });
}

export async function setGazouLabel(gl: GazouLabel): Promise<boolean> {
  const response = await apiPost<unknown>("set-gazou-label", gl);
  return response === true;
}

export async function setOnshi(onshi: Onshi): Promise<boolean> {
  const response = await apiPost<unknown>("set-onshi", onshi);
  return response === true;
}

export async function shahokokuhoUsage(shahokokuhoId: number): Promise<Visit[]> {
  const response = await apiGet("shahokokuho-usage", { "shahokokuho-id": shahokokuhoId });
  if (!Array.isArray(response)) return [];
  return response.flatMap((item) => {
    const result = visitSchema.safeParse(item);
    return result.success ? [result.data] : [];
  });
}

export async function shahokokuhoUsageSince(shahokokuhoId: number, date: string | Date): Promise<Visit[]> {
  const response = await apiGet("shahokokuho-usage-since", { "shahokokuho-id": shahokokuhoId, date: dateParam(date) });
  if (!Array.isArray(response)) return [];
  return response.flatMap((item) => {
    const result = visitSchema.safeParse(item);
    return result.success ? [result.data] : [];
  });
}

export async function stampPdf(fileName: string, stamp: string): Promise<boolean> {
  const response = await apiPost("stamp-pdf", null, { "file-name": fileName, stamp });
  return response === true;
}

export async function uploadPatientImage(patientId: number, data: FormData): Promise<boolean> {
  const response = await apiPost<unknown>("upload-patient-image", data, { "patient-id": patientId });
  return response === true;
}

export async function deleteAppointTime(appointTimeId: number): Promise<boolean> {
  const response = await apiPost("delete-appoint-time", null, { "appoint-time-id": appointTimeId });
  return response === true;
}

export async function deleteConductDrug(conductDrugId: number): Promise<boolean> {
  const response = await apiPost("delete-conduct-drug", null, { "conduct-drug-id": conductDrugId });
  return response === true;
}

export async function deleteConductEx(conductId: number): Promise<boolean> {
  const response = await apiPost("delete-conduct-ex", null, { "conduct-id": conductId });
  return response === true;
}

export async function deleteConductKizai(conductKizaiId: number): Promise<boolean> {
  const response = await apiPost("delete-conduct-kizai", null, { "conduct-kizai-id": conductKizaiId });
  return response === true;
}

export async function deleteConductShinryou(conductShinryouId: number): Promise<boolean> {
  const response = await apiPost("delete-conduct-shinryou", null, { "conduct-shinryou-id": conductShinryouId });
  return response === true;
}

export async function deleteDiseaseEx(diseaseId: number): Promise<boolean> {
  const response = await apiPost("delete-disease-ex", null, { "disease-id": diseaseId });
  return response === true;
}

export async function deleteKouhi(kouhiId: number): Promise<boolean> {
  const response = await apiPost("delete-kouhi", null, { "kouhi-id": kouhiId });
  return response === true;
}

export async function deleteKoukikourei(koukikoureiId: number): Promise<boolean> {
  const response = await apiPost("delete-koukikourei", null, { "koukikourei-id": koukikoureiId });
  return response === true;
}

export async function deletePatient(patientId: number): Promise<boolean> {
  const response = await apiPost("delete-patient", null, { "patient-id": patientId });
  return response === true;
}

export async function deleteShahokokuho(shahokokuhoId: number): Promise<boolean> {
  const response = await apiPost("delete-shahokokuho", null, { "shahokokuho-id": shahokokuhoId });
  return response === true;
}

export async function deleteShinryou(shinryouId: number): Promise<boolean> {
  const response = await apiPost("delete-shinryou", null, { "shinryou-id": shinryouId });
  return response === true;
}

export async function deleteText(textId: number): Promise<boolean> {
  const response = await apiPost("delete-text", null, { "text-id": textId });
  return response === true;
}

export async function deleteVisit(visitId: number): Promise<boolean> {
  const response = await apiPost("delete-visit", null, { "visit-id": visitId });
  return response === true;
}

export async function deleteVisitFromReception(visitId: number): Promise<boolean> {
  const response = await apiPost("delete-visit-from-reception", null, { "visit-id": visitId });
  return response === true;
}

export async function endDisease(
  diseaseId: number,
  endDate: Date | string,
  endReason: string,
): Promise<boolean> {
  const response = await apiGet("end-disease", {
    "disease-id": diseaseId,
    "end-date": dateParam(endDate),
    "end-reason": endReason,
  });
  return response === true;
}

export async function enterChargeValue(visitId: number, chargeValue: number): Promise<Charge> {
  // POST (not GET): this mutates, and browsers transparently retry idempotent
  // GETs on a dropped connection, which duplicated the charge insert.
  const response = await apiPost("enter-charge-value", null, {
    "visit-id": visitId,
    "charge-value": chargeValue,
  });
  const result = chargeSchema.safeParse(response);
  if (!result.success) {
    throw new Error("enter-charge-value: invalid response");
  }
  return result.data;
}

export async function enterConductDrug(conductDrug: ConductDrug): Promise<ConductDrug> {
  const response = await apiPost<unknown>("enter-conduct-drug", conductDrug);
  const result = conductDrugSchema.safeParse(response);
  if (!result.success) {
    throw new Error("enter-conduct-drug: invalid response");
  }
  return result.data;
}

export async function enterConductKizai(conductKizai: ConductKizai): Promise<ConductKizai> {
  const response = await apiPost<unknown>("enter-conduct-kizai", conductKizai);
  const result = conductKizaiSchema.safeParse(response);
  if (!result.success) {
    throw new Error("enter-conduct-kizai: invalid response");
  }
  return result.data;
}

export async function enterConductShinryou(conductShinryou: ConductShinryou): Promise<ConductShinryou> {
  const response = await apiPost<unknown>("enter-conduct-shinryou", conductShinryou);
  const result = conductShinryouSchema.safeParse(response);
  if (!result.success) {
    throw new Error("enter-conduct-shinryou: invalid response");
  }
  return result.data;
}

export async function enterDiseaseEx(data: DiseaseEnterData): Promise<number> {
  const response = await apiPost<unknown>("enter-disease-ex", data);
  if (typeof response !== "number") {
    throw new Error("enter-disease-ex: invalid response");
  }
  return response;
}

export async function enterKouhi(kouhi: Kouhi): Promise<Kouhi> {
  const response = await apiPost<unknown>("enter-kouhi", kouhi);
  const result = kouhiSchema.safeParse(response);
  if (!result.success) {
    throw new Error("enter-kouhi: invalid response");
  }
  return result.data;
}

export async function enterKoukikourei(koukikourei: Koukikourei): Promise<Koukikourei> {
  const response = await apiPost<unknown>("enter-koukikourei", koukikourei);
  const result = koukikoureiSchema.safeParse(response);
  if (!result.success) {
    throw new Error("enter-koukikourei: invalid response");
  }
  return result.data;
}

export async function enterPatient(patient: Patient): Promise<Patient> {
  const response = await apiPost<unknown>("enter-patient", patient);
  const result = patientSchema.safeParse(response);
  if (!result.success) {
    throw new Error("enter-patient: invalid response");
  }
  return result.data;
}

export async function enterPayment(payment: Payment): Promise<boolean> {
  const response = await apiPost<unknown>("enter-payment", payment);
  return response === true;
}

export async function enterShahokokuho(shahokokuho: Shahokokuho): Promise<Shahokokuho> {
  const response = await apiPost<unknown>("enter-shahokokuho", shahokokuho);
  const result = shahokokuhoSchema.safeParse(response);
  if (!result.success) {
    throw new Error("enter-shahokokuho: invalid response");
  }
  return result.data;
}

export async function enterWqueue(wqueue: Wqueue): Promise<boolean> {
  const response = await apiPost<unknown>("enter-wqueue", wqueue);
  return response === true;
}

const fillAppointTimeSlotSchema = appointTimeSchema.omit({
  appointTimeId: true,
});

export type FillAppointTimeSlot = Omit<AppointTime, "appointTimeId">;

export async function listFillAppointTimeSlots(
  from: Date | string,
  upto: Date | string,
): Promise<FillAppointTimeSlot[]> {
  const response = await apiGet("list-fill-appoint-time-slots", {
    from: dateParam(from),
    upto: dateParam(upto),
  });
  if (!Array.isArray(response)) return [];
  return response.flatMap((item) => {
    const result = fillAppointTimeSlotSchema.safeParse(item);
    return result.success ? [result.data] : [];
  });
}

export async function findConduct(conductId: number): Promise<Conduct | null> {
  const response = await apiGet("find-conduct", { "conduct-id": conductId });
  if (response === null) return null;
  const result = conductSchema.safeParse(response);
  return result.success ? result.data : null;
}

export async function findUsageMasterByUsageName(name: string): Promise<UsageMaster | undefined> {
  const response = await apiGet("find-usage-master-by-usage-name", { name });
  if (response === undefined || response === null) return undefined;
  const result = usageMasterSchema.safeParse(response);
  return result.success ? result.data : undefined;
}

export async function findWqueue(visitId: number): Promise<Wqueue | null> {
  const response = await apiGet("find-wqueue", { "visit-id": visitId });
  if (response === null) return null;
  const result = wqueueSchema.safeParse(response);
  return result.success ? result.data : null;
}

export async function getAppointTime(appointTimeId: number): Promise<AppointTime> {
  const response = await apiGet("get-appoint-time", { "appoint-time-id": appointTimeId });
  const result = appointTimeSchema.safeParse(response);
  if (!result.success) {
    throw new Error("get-appoint-time: invalid response");
  }
  return result.data;
}

export async function getCharge(visitId: number): Promise<Charge> {
  const response = await apiGet("get-charge", { "visit-id": visitId });
  const result = chargeSchema.safeParse(response);
  if (!result.success) {
    throw new Error("get-charge: invalid response");
  }
  return result.data;
}

export async function getConduct(conductId: number): Promise<Conduct> {
  const response = await apiGet("get-conduct", { "conduct-id": conductId });
  const result = conductSchema.safeParse(response);
  if (!result.success) {
    throw new Error("get-conduct: invalid response");
  }
  return result.data;
}

export async function getConductDrugEx(conductDrugId: number): Promise<ConductDrugEx> {
  const response = await apiGet("get-conduct-drug-ex", { "conduct-drug-id": conductDrugId });
  const result = conductDrugExSchema.safeParse(response);
  if (!result.success) {
    throw new Error("get-conduct-drug-ex: invalid response");
  }
  return result.data;
}

export async function getConductEx(conductId: number): Promise<ConductEx> {
  const response = await apiGet("get-conduct-ex", { "conduct-id": conductId });
  const result = conductExSchema.safeParse(response);
  if (!result.success) {
    throw new Error("get-conduct-ex: invalid response");
  }
  return result.data;
}

export async function getConductKizaiEx(conductKizaiId: number): Promise<ConductKizaiEx> {
  const response = await apiGet("get-conduct-kizai-ex", { "conduct-kizai-id": conductKizaiId });
  const result = conductKizaiExSchema.safeParse(response);
  if (!result.success) {
    throw new Error("get-conduct-kizai-ex: invalid response");
  }
  return result.data;
}

export async function getConductShinryou(conductShinryouId: number): Promise<ConductShinryou> {
  const response = await apiGet("get-conduct-shinryou", { "conduct-shinryou-id": conductShinryouId });
  const result = conductShinryouSchema.safeParse(response);
  if (!result.success) {
    throw new Error("get-conduct-shinryou: invalid response");
  }
  return result.data;
}

export async function getConductShinryouEx(conductShinryouId: number): Promise<ConductShinryouEx> {
  const response = await apiGet("get-conduct-shinryou-ex", { "conduct-shinryou-id": conductShinryouId });
  const result = conductShinryouExSchema.safeParse(response);
  if (!result.success) {
    throw new Error("get-conduct-shinryou-ex: invalid response");
  }
  return result.data;
}

export async function getDiseaseEx(diseaseId: number): Promise<DiseaseData> {
  const response = await apiGet("get-disease-ex", { "disease-id": diseaseId });
  const result = diseaseDataSchema.safeParse(response);
  if (!result.success) {
    throw new Error("get-disease-ex: invalid response");
  }
  return result.data;
}

export async function getKouhi(kouhiId: number): Promise<Kouhi> {
  const response = await apiGet("get-kouhi", { "kouhi-id": kouhiId });
  const result = kouhiSchema.safeParse(response);
  if (!result.success) {
    throw new Error("get-kouhi: invalid response");
  }
  return result.data;
}

export async function getKoukikourei(koukikoureiId: number): Promise<Koukikourei> {
  const response = await apiGet("get-koukikourei", { "koukikourei-id": koukikoureiId });
  const result = koukikoureiSchema.safeParse(response);
  if (!result.success) {
    throw new Error("get-koukikourei: invalid response");
  }
  return result.data;
}

export async function getNextAppEventId(): Promise<number> {
  const response = await apiGet("get-next-app-event-id");
  return typeof response === "number" ? response : 0;
}

export async function getPatient(patientId: number): Promise<Patient> {
  const response = await apiGet("get-patient", { "patient-id": patientId });
  const result = patientSchema.safeParse(response);
  if (!result.success) {
    throw new Error("get-patient: invalid response");
  }
  return result.data;
}

export function getRyouyouKeikakushoMasterText(patientId: number): Promise<unknown> {
  return apiGet("get-ryouyou-keikakusho-master-text", { "patient-id": patientId });
}

export async function getShahokokuho(shahokokuhoId: number): Promise<Shahokokuho> {
  const response = await apiGet("get-shahokokuho", { "shahokokuho-id": shahokokuhoId });
  const result = shahokokuhoSchema.safeParse(response);
  if (!result.success) {
    throw new Error("get-shahokokuho: invalid response");
  }
  return result.data;
}

export async function getShinryouEx(shinryouId: number): Promise<ShinryouEx> {
  const response = await apiGet("get-shinryou-ex", { "shinryou-id": shinryouId });
  const result = shinryouExSchema.safeParse(response);
  if (!result.success) {
    throw new Error("get-shinryou-ex: invalid response");
  }
  return result.data;
}

export async function getText(textId: number): Promise<Text> {
  const response = await apiGet("get-text", { "text-id": textId });
  const result = textSchema.safeParse(response);
  if (!result.success) {
    throw new Error("get-text: invalid response");
  }
  return result.data;
}

export async function getVisit(visitId: number): Promise<Visit> {
  const response = await apiGet("get-visit", { "visit-id": visitId });
  const result = visitSchema.safeParse(response);
  if (!result.success) {
    throw new Error("get-visit: invalid response");
  }
  return result.data;
}

export async function listConductForVisit(visitId: number): Promise<Conduct[]> {
  const response = await apiGet("list-conduct-for-visit", { "visit-id": visitId });
  if (!Array.isArray(response)) return [];
  return response.flatMap((item) => {
    const result = conductSchema.safeParse(item);
    return result.success ? [result.data] : [];
  });
}

export async function listCurrentDiseaseEx(patientId: number): Promise<DiseaseData[]> {
  const response = await apiGet("list-current-disease-ex", { "patient-id": patientId });
  if (!Array.isArray(response)) return [];
  return response.flatMap((item) => {
    const result = diseaseDataSchema.safeParse(item);
    return result.success ? [result.data] : [];
  });
}

export async function listDiseaseActiveAt(
  patientId: number,
  from: Date | string,
  upto: Date | string,
): Promise<Disease[]> {
  const response = await apiGet("list-disease-active-at", {
    "patient-id": patientId,
    from: dateParam(from),
    upto: dateParam(upto),
  });
  if (!Array.isArray(response)) return [];
  return response.flatMap((item) => {
    const result = diseaseSchema.safeParse(item);
    return result.success ? [result.data] : [];
  });
}

export async function listDiseaseEx(patientId: number): Promise<DiseaseData[]> {
  const response = await apiGet("list-disease-ex", { "patient-id": patientId });
  if (!Array.isArray(response)) return [];
  return response.flatMap((item) => {
    const result = diseaseDataSchema.safeParse(item);
    return result.success ? [result.data] : [];
  });
}

export async function listDiseaseExActiveAt(
  patientId: number,
  at: string | Date,
): Promise<DiseaseData[]> {
  const response = await apiGet("list-disease-ex-active-at", {
    "patient-id": patientId,
    at: dateParam(at),
  });
  if (!Array.isArray(response)) return [];
  return response.flatMap((item) => {
    const result = diseaseDataSchema.safeParse(item);
    return result.success ? [result.data] : [];
  });
}

export async function listIyakuhinMasterByIppanmei(ippanmei: string, at: string | Date): Promise<IyakuhinMaster[]> {
  const response = await apiGet("list-iyakuhin-master-by-ippanmei", { ippanmei, at: dateParam(at) });
  if (!Array.isArray(response)) return [];
  return response.flatMap((item) => {
    const result = iyakuhinMasterSchema.safeParse(item);
    return result.success ? [result.data] : [];
  });
}

export async function listIyakuhinMasterByIppanmeicode(ippanmeicode: string, at: string | Date): Promise<IyakuhinMaster[]> {
  const response = await apiGet("list-iyakuhin-master-by-ippanmeicode", { ippanmeicode, at: dateParam(at) });
  if (!Array.isArray(response)) return [];
  return response.flatMap((item) => {
    const result = iyakuhinMasterSchema.safeParse(item);
    return result.success ? [result.data] : [];
  });
}

export async function listPayment(visitId: number): Promise<Payment[]> {
  const response = await apiGet("list-payment", { "visit-id": visitId });
  if (!Array.isArray(response)) return [];
  return response.flatMap((item) => {
    const result = paymentSchema.safeParse(item);
    return result.success ? [result.data] : [];
  });
}

export async function listShinryouForVisit(visitId: number): Promise<Shinryou[]> {
  const response = await apiGet("list-shinryou-for-visit", { "visit-id": visitId });
  if (!Array.isArray(response)) return [];
  return response.flatMap((item) => {
    const result = shinryouSchema.safeParse(item);
    return result.success ? [result.data] : [];
  });
}

export async function listTextForVisit(visitId: number): Promise<Text[]> {
  const response = await apiGet("list-text-for-visit", { "visit-id": visitId });
  if (!Array.isArray(response)) return [];
  return response.flatMap((item) => {
    const result = textSchema.safeParse(item);
    return result.success ? [result.data] : [];
  });
}

export async function listVisitByPatientReverse(patientId: number, offset: number, count: number): Promise<Visit[]> {
  const response = await apiGet("list-visit-by-patient-reverse", { "patient-id": patientId, offset, count });
  if (!Array.isArray(response)) return [];
  return response.flatMap((item) => {
    const result = visitSchema.safeParse(item);
    return result.success ? [result.data] : [];
  });
}

export async function listVisitIdByDateIntervalAndPatient(fromDate: string, uptoDate: string, patientId: number): Promise<number[]> {
  const response = await apiGet("list-visit-id-by-date-interval-and-patient", { from: fromDate, upto: uptoDate, "patient-id": patientId });
  if (!Array.isArray(response)) return [];
  return response.flatMap((item) => (typeof item === "number" ? [item] : []));
}

export async function listVisitDatesByPatientAndShinryoucode(patientId: number, shinryoucode: number): Promise<string[]> {
  const response = await apiGet("list-visit-dates-by-patient-and-shinryoucode", { "patient-id": patientId, shinryoucode });
  if (!Array.isArray(response)) return [];
  return response.flatMap((item) => (typeof item === "string" ? [item] : []));
}

export async function listVisitIdByPatientAndMonth(patientId: number, year: number, month: number): Promise<number[]> {
  const response = await apiGet("list-visit-id-by-patient-and-month", { "patient-id": patientId, year, month });
  if (!Array.isArray(response)) return [];
  return response.flatMap((item) => (typeof item === "number" ? [item] : []));
}

export async function listVisitIdInDateInterval(fromDate: string, uptoDate: string): Promise<number[]> {
  const response = await apiGet("list-visit-id-in-date-interval", { from: fromDate, upto: uptoDate });
  if (!Array.isArray(response)) return [];
  return response.flatMap((item) => (typeof item === "number" ? [item] : []));
}

export async function listWqueue(): Promise<Wqueue[]> {
  const response = await apiGet("list-wqueue");
  if (!Array.isArray(response)) return [];
  return response.flatMap((item) => {
    const result = wqueueSchema.safeParse(item);
    return result.success ? [result.data] : [];
  });
}

export async function registerAppoint(appoint: Appoint): Promise<Appoint> {
  const response = await apiPost<unknown>("register-appoint", appoint);
  const result = appointSchema.safeParse(response);
  if (!result.success) {
    throw new Error("register-appoint: invalid response");
  }
  return result.data;
}

export async function resolveByoumeiMasterByName(name: string, at: string | Date): Promise<number | null> {
  const response = await apiGet("resolve-byoumei-master-by-name", { name, at: dateParam(at) });
  if (response != null && typeof response === "object" && "shoubyoumeicode" in response) {
    return (response as { shoubyoumeicode: number }).shoubyoumeicode;
  }
  return null;
}

export async function resolveShuushokugoMasterByName(name: string): Promise<number | null> {
  const response = await apiGet("resolve-shuushokugo-master-by-name", { name });
  if (response != null && typeof response === "object" && "shuushokugocode" in response) {
    return (response as { shuushokugocode: number }).shuushokugocode;
  }
  return null;
}

export function saveRyouyouKeikakushoMasterText(patientId: number, data: unknown): Promise<void> {
  return apiPost<void>("save-ryouyou-keikakusho-master-text", data, { "patient-id": patientId });
}

export async function searchAppointByPatientName(name: string): Promise<[Appoint, AppointTime][]> {
  const response = await apiGet("search-appoint-by-patient-name", { name });
  if (!Array.isArray(response)) return [];
  return response.flatMap((item) => {
    if (!Array.isArray(item) || item.length < 2) return [];
    const appointResult = appointSchema.safeParse(item[0]);
    const timeResult = appointTimeSchema.safeParse(item[1]);
    if (!appointResult.success || !timeResult.success) return [];
    return [[appointResult.data, timeResult.data] as [Appoint, AppointTime]];
  });
}

export async function searchAppointByPatientName2(
  text1: string,
  text2: string,
): Promise<[Appoint, AppointTime][]> {
  const response = await apiGet("search-appoint-by-patient-name2", { text1, text2 });
  if (!Array.isArray(response)) return [];
  return response.flatMap((item) => {
    if (!Array.isArray(item) || item.length < 2) return [];
    const appointResult = appointSchema.safeParse(item[0]);
    const timeResult = appointTimeSchema.safeParse(item[1]);
    if (!appointResult.success || !timeResult.success) return [];
    return [[appointResult.data, timeResult.data] as [Appoint, AppointTime]];
  });
}

export async function selectUsageMasterByUsageName(name: string): Promise<UsageMaster[]> {
  const response = await apiGet("select-usage-master-by-usage-name", { name });
  if (!Array.isArray(response)) return [];
  return response.flatMap((item) => {
    const result = usageMasterSchema.safeParse(item);
    return result.success ? [result.data] : [];
  });
}

export async function startVisit(patientId: number, at?: DateWrapperLike): Promise<Visit> {
  const params: QueryParams = { "patient-id": patientId };
  if (at !== undefined) {
    params["at"] = DateWrapper.from(at).asSqlDateTime();
  }
  // POST (not GET): this creates a visit, and browsers transparently retry
  // idempotent GETs on a churned keep-alive connection, which would duplicate it.
  const response = await apiPost("start-visit", null, params);
  const result = visitSchema.safeParse(response);
  if (!result.success) {
    throw new Error("start-visit: invalid response");
  }
  return result.data;
}

export async function startVisitWithHoken(
  patientId: number,
  hokenIdSet: HokenIdSet,
  at?: Date | string,
): Promise<Visit> {
  const params: QueryParams = { "patient-id": patientId };
  if (at !== undefined) {
    params["at"] = at instanceof Date ? DateWrapper.fromDate(at).asSqlDate() : at;
  }
  const response = await apiPost<unknown>("start-visit-with-hoken", hokenIdSet, params);
  const result = visitSchema.safeParse(response);
  if (!result.success) {
    throw new Error("start-visit-with-hoken: invalid response");
  }
  return result.data;
}

export async function updateAppoint(appoint: Appoint): Promise<boolean> {
  const response = await apiPost<unknown>("update-appoint", appoint);
  return response === true;
}

export async function updateAppointTime(appointTime: AppointTime): Promise<boolean> {
  const response = await apiPost<unknown>("update-appoint-time", appointTime);
  return response === true;
}

export async function updateChargeValue(visitId: number, chargeValue: number): Promise<Charge> {
  const response = await apiPost("update-charge-value", null, {
    "visit-id": visitId,
    "charge-value": chargeValue,
  });
  const result = chargeSchema.safeParse(response);
  if (!result.success) {
    throw new Error("update-charge-value: invalid response");
  }
  return result.data;
}

export async function updateConduct(conduct: Conduct): Promise<boolean> {
  const response = await apiPost<unknown>("update-conduct", conduct);
  return response === true;
}

export async function updateConductShinryou(conductShinryou: ConductShinryou): Promise<boolean> {
  const response = await apiPost<unknown>("update-conduct-shinryou", conductShinryou);
  return response === true;
}

export async function updateDisease(disease: Disease): Promise<boolean> {
  const response = await apiPost<unknown>("update-disease", disease);
  return response === true;
}

export async function updateDiseaseEx(disease: Disease, shuushokugocodes: number[]): Promise<boolean> {
  const response = await apiPost<unknown>("update-disease-ex", [disease, shuushokugocodes]);
  return response === true;
}

export async function updateKouhi(kouhi: Kouhi): Promise<boolean> {
  const response = await apiPost<unknown>("update-kouhi", kouhi);
  return response === true;
}

export async function updateKoukikourei(koukikourei: Koukikourei): Promise<boolean> {
  const response = await apiPost<unknown>("update-koukikourei", koukikourei);
  return response === true;
}

export async function updatePatient(patient: Patient): Promise<boolean> {
  const response = await apiPost<unknown>("update-patient", patient);
  return response === true;
}

export async function updateRoujin(roujin: Roujin): Promise<boolean> {
  const response = await apiPost<unknown>("update-roujin", roujin);
  return response === true;
}

export async function updateShahokokuho(shahokokuho: Shahokokuho): Promise<boolean> {
  const response = await apiPost<unknown>("update-shahokokuho", shahokokuho);
  return response === true;
}

export async function updateShinryou(shinryou: Shinryou): Promise<boolean> {
  const response = await apiPost<unknown>("update-shinryou", shinryou);
  return response === true;
}

export async function updateText(text: Text): Promise<boolean> {
  const response = await apiPost<unknown>("update-text", text);
  return response === true;
}

export async function updateVisit(visit: Visit): Promise<boolean> {
  const response = await apiPost<unknown>("update-visit", visit);
  return response === true;
}

export async function updateWqueue(wqueue: Wqueue): Promise<boolean> {
  const response = await apiPost<unknown>("update-wqueue", wqueue);
  return response === true;
}
