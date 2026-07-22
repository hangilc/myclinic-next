import { z } from "zod";

export const hokenIdSetSchema = z.object({
  shahokokuhoId: z.number(),
  koukikoureiId: z.number(),
  roujinId: z.number(),
  kouhi1Id: z.number(),
  kouhi2Id: z.number(),
  kouhi3Id: z.number()
});

export type HokenIdSet = z.infer<typeof hokenIdSetSchema>;
