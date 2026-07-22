import { z } from "zod";

export const shinryouSchema = z.object({
  shinryouId: z.number(),
  visitId: z.number(),
  shinryoucode: z.number(),
  memo: z.record(z.unknown()).optional()
});

export type Shinryou = z.infer<typeof shinryouSchema>;
