import { z } from "zod";

export const appEventSchema = z.object({
  appEventId: z.number(),
  createdAt: z.string(),
  model: z.string(),
  kind: z.string(),
  data: z.string(),
});

export type AppEvent = z.infer<typeof appEventSchema>;
