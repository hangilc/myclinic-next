import { z } from "zod";

export const byoumeiMasterSchema = z.object({
  shoubyoumeicode: z.number(),
  name: z.string(),
  validFrom: z.string(),
  validUpto: z.string()
});

export type ByoumeiMaster = z.infer<typeof byoumeiMasterSchema>;
