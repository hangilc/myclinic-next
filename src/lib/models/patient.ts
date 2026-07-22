import { z } from "zod";

export const patientSchema = z.object({
  patientId: z.number(),
  lastName: z.string(),
  firstName: z.string(),
  lastNameYomi: z.string(),
  firstNameYomi: z.string(),
  sex: z.string(),
  birthday: z.string(),
  address: z.string(),
  phone: z.string(),
  memo: z.record(z.string(), z.unknown()).optional()
});

export type Patient = z.infer<typeof patientSchema>;
