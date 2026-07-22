import { z } from "zod";

export const textSchema = z.object({
  textId: z.number(),
  visitId: z.number(),
  content: z.string(),
  memo: z.string().optional()
});

export type Text = z.infer<typeof textSchema>;
