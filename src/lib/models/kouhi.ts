import { z } from "zod";

export const kouhiSchema = z.object({
  kouhiId: z.number(),
  futansha: z.number(),
  jukyuusha: z.number(),
  validFrom: z.string(),
  validUpto: z.string(),
  patientId: z.number(),
  memo: z.string().optional()
});

export type Kouhi = z.infer<typeof kouhiSchema>;
