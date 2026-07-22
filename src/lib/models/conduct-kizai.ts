import { z } from "zod";

export const conductKizaiSchema = z.object({
  conductKizaiId: z.number(),
  conductId: z.number(),
  kizaicode: z.number(),
  amount: z.number()
});

export type ConductKizai = z.infer<typeof conductKizaiSchema>;
