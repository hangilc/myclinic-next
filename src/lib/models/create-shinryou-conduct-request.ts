import { z } from "zod";

import { conductDrugSchema } from "@/lib/models/conduct-drug";
import { conductKizaiSchema } from "@/lib/models/conduct-kizai";
import { conductShinryouSchema } from "@/lib/models/conduct-shinryou";
import { shinryouSchema } from "@/lib/models/shinryou";

export const createConductRequestSchema = z.object({
  visitId: z.number(),
  kind: z.number(),
  labelOption: z.string().nullable().optional(),
  shinryouList: z.array(conductShinryouSchema),
  drugs: z.array(conductDrugSchema),
  kizaiList: z.array(conductKizaiSchema)
});

export const createShinryouConductRequestSchema = z.object({
  shinryouList: z.array(shinryouSchema),
  conducts: z.array(createConductRequestSchema)
});

export type CreateConductRequest = z.infer<typeof createConductRequestSchema>;
export type CreateShinryouConductRequest = z.infer<
  typeof createShinryouConductRequestSchema
>;
