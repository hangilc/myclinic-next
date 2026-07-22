import { z } from "zod";

export const koukikoureiSchema = z.object({
  koukikoureiId: z.number(),
  patientId: z.number(),
  hokenshaBangou: z.string(),
  hihokenshaBangou: z.string(),
  futanWari: z.number(),
  validFrom: z.string(),
  validUpto: z.string()
});

export type Koukikourei = z.infer<typeof koukikoureiSchema>;
