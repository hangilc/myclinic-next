import { z } from "zod";
import { patientSchema } from "@/lib/models/patient";
import { visitSchema } from "@/lib/models/visit";
import { wqueueSchema } from "@/lib/models/wqueue";

export const wqueueFullSchema = z.object({
  wqueue: wqueueSchema,
  visit: visitSchema,
  patient: patientSchema
});

export type WqueueFull = z.infer<typeof wqueueFullSchema>;
