import { z } from "zod";

export const roujinSchema = z.object({
  roujinId: z.number(),
  patientId: z.number(),
  shichouson: z.number(),
  jukyuusha: z.number(),
  futanWari: z.number(),
  validFrom: z.string(),
  validUpto: z.string()
});

export type Roujin = z.infer<typeof roujinSchema>;
