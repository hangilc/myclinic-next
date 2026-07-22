import { z } from "zod";

export const clinicOperationSchema = z.object({
  type: z.string(),
  code: z.string(),
  name: z.string().optional().default(""),
});

export type ClinicOperation = z.infer<typeof clinicOperationSchema>;
