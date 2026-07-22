import { z } from "zod";

export const conductDrugSchema = z.object({
  conductDrugId: z.number(),
  conductId: z.number(),
  iyakuhincode: z.number(),
  amount: z.number()
});

export type ConductDrug = z.infer<typeof conductDrugSchema>;
