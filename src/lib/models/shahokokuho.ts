import { z } from "zod";

export const shahokokuhoSchema = z.object({
  shahokokuhoId: z.number(),
  patientId: z.number(),
  hokenshaBangou: z.number(),
  hihokenshaKigou: z.string(),
  hihokenshaBangou: z.string(),
  honninStore: z.number(),
  validFrom: z.string(),
  validUpto: z.string(),
  koureiStore: z.number(),
  edaban: z.string()
});

export type Shahokokuho = z.infer<typeof shahokokuhoSchema>;
