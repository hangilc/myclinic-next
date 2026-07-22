import { z } from "zod";

export const chargeSchema = z.object({
  visitId: z.number(),
  charge: z.number()
});

export type Charge = z.infer<typeof chargeSchema>;
