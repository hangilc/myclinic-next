import { z } from "zod";
import { shinryouMasterSchema } from "@/lib/models/shinryou-master";

export const shinryouExSchema = z.object({
  shinryouId: z.number(),
  visitId: z.number(),
  shinryoucode: z.number(),
  memo: z.record(z.unknown()).optional(),
  master: shinryouMasterSchema
});

export type ShinryouEx = z.infer<typeof shinryouExSchema>;
