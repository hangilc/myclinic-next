import type { RowDataPacket } from "mysql2/promise";

import { visitSchema, type Visit } from "@/lib/models/visit";
import type { Wqueue } from "@/lib/models/wqueue";
import { wqueueSchema } from "@/lib/models/wqueue";
import { patientSchema, type Patient } from "@/lib/models/patient";
import {
  shahokokuhoSchema,
  type Shahokokuho
} from "@/lib/models/shahokokuho";
import {
  koukikoureiSchema,
  type Koukikourei
} from "@/lib/models/koukikourei";
import { roujinSchema, type Roujin } from "@/lib/models/roujin";
import { kouhiSchema, type Kouhi } from "@/lib/models/kouhi";

export interface PatientRow extends RowDataPacket {
  patientId: number;
  lastName: string;
  firstName: string;
  lastNameYomi: string;
  firstNameYomi: string;
  sex: string;
  birthday: string;
  address: string;
  phone: string;
  memo: unknown;
}

export function normalizeJsonMemo(
  memo: unknown
): Record<string, unknown> | undefined {
  if (memo == null || memo === "") {
    return undefined;
  }
  if (typeof memo === "object" && !Array.isArray(memo)) {
    return memo as Record<string, unknown>;
  }
  if (typeof memo === "string") {
    try {
      const parsed = JSON.parse(memo);
      if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) {
        return parsed as Record<string, unknown>;
      }
    } catch {
      return { value: memo };
    }
    return { value: memo };
  }
  return { value: String(memo) };
}

export function normalizePatientMemo(
  memo: unknown
): Record<string, unknown> | undefined {
  return normalizeJsonMemo(memo);
}

export function mapPatient(row: PatientRow): Patient {
  return patientSchema.parse({
    ...row,
    memo: normalizeJsonMemo(row.memo)
  });
}

export interface VisitRow extends RowDataPacket {
  visitId: number;
  patientId: number;
  visitedAt: string;
  shahokokuhoId: number;
  roujinId: number;
  kouhi1Id: number;
  kouhi2Id: number;
  kouhi3Id: number;
  koukikoureiId: number;
  attributes: unknown;
}

export function mapVisit(row: VisitRow): Visit {
  return visitSchema.parse({
    ...row,
    attributes: normalizeJsonMemo(row.attributes)
  });
}

export interface WqueueRow extends RowDataPacket {
  visitId: number;
  waitState: number;
}

export function mapWqueue(row: WqueueRow): Wqueue {
  return wqueueSchema.parse(row);
}

export interface ShahokokuhoRow extends RowDataPacket {
  shahokokuhoId: number;
  patientId: number;
  hokenshaBangou: number;
  hihokenshaKigou: string;
  hihokenshaBangou: string;
  honninStore: number;
  validFrom: string;
  validUpto: string;
  koureiStore: number;
  edaban: string;
}

export function mapShahokokuho(row: ShahokokuhoRow): Shahokokuho {
  return shahokokuhoSchema.parse(row);
}

export interface KoukikoureiRow extends RowDataPacket {
  koukikoureiId: number;
  patientId: number;
  hokenshaBangou: string;
  hihokenshaBangou: string;
  futanWari: number;
  validFrom: string;
  validUpto: string;
}

export function mapKoukikourei(row: KoukikoureiRow): Koukikourei {
  return koukikoureiSchema.parse(row);
}

export interface RoujinRow extends RowDataPacket {
  roujinId: number;
  patientId: number;
  shichouson: number;
  jukyuusha: number;
  futanWari: number;
  validFrom: string;
  validUpto: string;
}

export function mapRoujin(row: RoujinRow): Roujin {
  return roujinSchema.parse(row);
}

export interface KouhiRow extends RowDataPacket {
  kouhiId: number;
  futansha: number;
  jukyuusha: number;
  validFrom: string;
  validUpto: string;
  patientId: number;
  memo: string | null;
}

export function mapKouhi(row: KouhiRow): Kouhi {
  return kouhiSchema.parse({
    ...row,
    memo: row.memo ?? undefined
  });
}
