import { z } from "zod";
import { conductDrugExSchema } from "@/lib/models/conduct-drug-ex";
import { conductKizaiExSchema } from "@/lib/models/conduct-kizai-ex";
import { conductKindSchema } from "@/lib/models/conduct-kind";
import { conductShinryouExSchema } from "@/lib/models/conduct-shinryou-ex";

export const conductExSchema = z.object({
  conductId: z.number(),
  visitId: z.number(),
  kind: conductKindSchema,
  gazouLabel: z.string().optional(),
  drugs: z.array(conductDrugExSchema).optional().default([]),
  shinryouList: z.array(conductShinryouExSchema).optional().default([]),
  kizaiList: z.array(conductKizaiExSchema).optional().default([])
});

export type ConductEx = z.infer<typeof conductExSchema>;
