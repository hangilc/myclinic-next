import { z } from "zod";

export const onshiSchema = z.object({
  visitId: z.number(),
  kakunin: z.string()
});

export type Onshi = z.infer<typeof onshiSchema>;
