import { z } from "zod";
import { iyakuhinMasterSchema } from "@/lib/models/iyakuhin-master";

export const drugExSchema = z.object({
  drugId: z.number(),
  visitId: z.number(),
  iyakuhincode: z.number(),
  amount: z.number(),
  usage: z.string(),
  days: z.number(),
  categoryStore: z.number(),
  prescribed: z.boolean(),
  master: iyakuhinMasterSchema
});

export type DrugEx = z.infer<typeof drugExSchema>;

export const DRUG_CATEGORY_NAIFUKU = 0;
export const DRUG_CATEGORY_TONPUKU = 1;
export const DRUG_CATEGORY_GAIYOU = 2;
