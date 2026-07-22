import { z } from "zod";

export const appointTimeSchema = z.object({
  appointTimeId: z.number(),
  date: z.string(),
  fromTime: z.string(),
  untilTime: z.string(),
  kind: z.string(),
  capacity: z.number()
});

export type AppointTime = z.infer<typeof appointTimeSchema>;
