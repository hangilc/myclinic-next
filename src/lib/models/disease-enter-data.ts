import { z } from "zod";

export const diseaseEnterDataSchema = z.object({
  patientId: z.number(),
  byoumeicode: z.number(),
  startDate: z.string(),
  adjCodes: z.array(z.number())
});

export type DiseaseEnterData = z.infer<typeof diseaseEnterDataSchema>;
