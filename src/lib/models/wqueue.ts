import { z } from "zod";

export const wqueueSchema = z.object({
  visitId: z.number(),
  waitState: z.number()
});

export type Wqueue = z.infer<typeof wqueueSchema>;
