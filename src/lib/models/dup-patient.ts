import { z } from "zod";

import { patientSchema } from "@/lib/models/patient";

export const dupPatientSchema = z.object({
  patient1: patientSchema,
  patient2: patientSchema
});

export type DupPatient = z.infer<typeof dupPatientSchema>;
