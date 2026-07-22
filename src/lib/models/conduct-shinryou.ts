import { z } from "zod";

export const conductShinryouSchema = z.object({
  conductShinryouId: z.number(),
  conductId: z.number(),
  shinryoucode: z.number(),
  memo: z.record(z.unknown()).optional()
});

export type ConductShinryou = z.infer<typeof conductShinryouSchema>;
