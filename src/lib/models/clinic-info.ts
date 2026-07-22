import { z } from "zod";

export const clinicInfoSchema = z.object({
  name: z.string(),
  postalCode: z.string(),
  address: z.string(),
  tel: z.string(),
  fax: z.string(),
  todoufukencode: z.string(),
  tensuuhyoucode: z.string(),
  kikancode: z.string(),
  homepage: z.string(),
  doctorName: z.string(),
  doctorLastName: z.string(),
  doctorFirstName: z.string()
});

export type ClinicInfo = z.infer<typeof clinicInfoSchema>;
