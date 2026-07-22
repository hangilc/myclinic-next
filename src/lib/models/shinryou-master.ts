import { z } from "zod";

export const shinryouMasterSchema = z.object({
  shinryoucode: z.number(),
  name: z.string(),
  tensuuStore: z.string(),
  tensuuShikibetsu: z.string(),
  shuukeisaki: z.string(),
  houkatsukensa: z.string(),
  oushinkubun: z.string(),
  kensagroup: z.string(),
  validFrom: z.string(),
  validUpto: z.string(),
  chuukasan: z.number().optional(),
  chuukasanOrder: z.string().optional()
});

export type ShinryouMaster = z.infer<typeof shinryouMasterSchema>;
