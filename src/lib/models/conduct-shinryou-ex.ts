import { z } from "zod";
import { shinryouMasterSchema } from "@/lib/models/shinryou-master";

export const conductShinryouExSchema = z.object({
  conductShinryouId: z.number(),
  conductId: z.number(),
  shinryoucode: z.number(),
  master: shinryouMasterSchema,
  memo: z.record(z.unknown()).optional()
});

export type ConductShinryouEx = z.infer<typeof conductShinryouExSchema>;
