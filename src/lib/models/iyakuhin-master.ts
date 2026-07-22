import { z } from "zod";

export const iyakuhinMasterSchema = z.object({
  iyakuhincode: z.number(),
  yakkacode: z.string(),
  name: z.string(),
  yomi: z.string(),
  unit: z.string(),
  yakkaStore: z.string(),
  madoku: z.string(),
  kouhatsu: z.string(),
  zaikei: z.string(),
  validFrom: z.string(),
  validUpto: z.string(),
  senteiRyouyouKubun: z.number(),
  ippanmei: z.string(),
  ippanmeicode: z.string(),
  choukiShuusaihinKanren: z.number(),
  ippanmeiShohouKasanKubun: z.number()
});

export type IyakuhinMaster = z.infer<typeof iyakuhinMasterSchema>;
