import { z } from "zod";

export const paymentSchema = z.object({
  visitId: z.number(),
  amount: z.number(),
  paytime: z.string()
});

export type Payment = z.infer<typeof paymentSchema>;
