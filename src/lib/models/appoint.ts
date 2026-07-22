import { z } from "zod";

export const appointSchema = z.object({
  appointId: z.number(),
  appointTimeId: z.number(),
  patientName: z.string(),
  patientId: z.number(),
  memo: z.string().optional().default("")
});

export type Appoint = z.infer<typeof appointSchema>;
