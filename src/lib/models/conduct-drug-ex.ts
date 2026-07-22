import { z } from "zod";
import { iyakuhinMasterSchema } from "@/lib/models/iyakuhin-master";

export const conductDrugExSchema = z.object({
  conductDrugId: z.number(),
  conductId: z.number(),
  iyakuhincode: z.number(),
  amount: z.number(),
  master: iyakuhinMasterSchema
});

export type ConductDrugEx = z.infer<typeof conductDrugExSchema>;
