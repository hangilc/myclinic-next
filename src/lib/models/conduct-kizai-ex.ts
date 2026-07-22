import { z } from "zod";
import { kizaiMasterSchema } from "@/lib/models/kizai-master";

export const conductKizaiExSchema = z.object({
  conductKizaiId: z.number(),
  conductId: z.number(),
  kizaicode: z.number(),
  amount: z.number(),
  master: kizaiMasterSchema
});

export type ConductKizaiEx = z.infer<typeof conductKizaiExSchema>;
