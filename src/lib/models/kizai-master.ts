import { z } from "zod";

export const kizaiMasterSchema = z.object({
  kizaicode: z.number(),
  name: z.string(),
  yomi: z.string(),
  unit: z.string(),
  kingakuStore: z.string(),
  validFrom: z.string(),
  validUpto: z.string()
});

export type KizaiMaster = z.infer<typeof kizaiMasterSchema>;
