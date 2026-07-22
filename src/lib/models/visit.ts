import { z } from "zod";

export const visitSchema = z.object({
  visitId: z.number(),
  patientId: z.number(),
  visitedAt: z.string(),
  shahokokuhoId: z.number(),
  roujinId: z.number(),
  kouhi1Id: z.number(),
  kouhi2Id: z.number(),
  kouhi3Id: z.number(),
  koukikoureiId: z.number(),
  attributes: z.object({}).passthrough().optional()
});

export type Visit = z.infer<typeof visitSchema>;
