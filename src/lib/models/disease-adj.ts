import { z } from "zod";

export const diseaseAdjSchema = z.object({
  diseaseAdjId: z.number(),
  diseaseId: z.number(),
  shuushokugocode: z.number()
});

export type DiseaseAdj = z.infer<typeof diseaseAdjSchema>;
