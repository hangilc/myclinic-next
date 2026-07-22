import { z } from "zod";
import { patientSchema } from "@/lib/models/patient";
import { visitSchema } from "@/lib/models/visit";

export const recentVisitFullSchema = z.object({
  visit: visitSchema,
  patient: patientSchema
});

export type RecentVisitFull = z.infer<typeof recentVisitFullSchema>;
