import { z } from "zod";

export const prescExampleSchema = z.object({
  prescExampleId: z.number(),
  iyakuhincode: z.number(),
  masterValidFrom: z.string(),
  amount: z.string(),
  usage: z.string(),
  days: z.number(),
  category: z.number(),
  comment: z.string()
});

export type PrescExample = z.infer<typeof prescExampleSchema>;
