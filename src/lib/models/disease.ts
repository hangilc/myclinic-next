import { z } from "zod";

export const diseaseSchema = z.object({
  diseaseId: z.number(),
  patientId: z.number(),
  shoubyoumeicode: z.number(),
  startDate: z.string(),
  endDate: z.string(),
  endReasonStore: z.string()
});

export type Disease = z.infer<typeof diseaseSchema>;
