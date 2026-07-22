import { z } from "zod";
import { chargeSchema } from "@/lib/models/charge";
import { conductExSchema } from "@/lib/models/conduct-ex";
import { drugExSchema } from "@/lib/models/drug-ex";
import { hokenInfoSchema } from "@/lib/models/hoken-info";
import { paymentSchema } from "@/lib/models/payment";
import { patientSchema } from "@/lib/models/patient";
import { shinryouExSchema } from "@/lib/models/shinryou-ex";
import { textSchema } from "@/lib/models/text";

export const visitExSchema = z.object({
  visitId: z.number(),
  visitedAt: z.string(),
  attributes: z.object({}).passthrough().optional(),
  patient: patientSchema,
  hoken: hokenInfoSchema,
  texts: z.array(textSchema).optional().default([]),
  drugs: z.array(drugExSchema).optional().default([]),
  shinryouList: z.array(shinryouExSchema).optional().default([]),
  conducts: z.array(conductExSchema).optional().default([]),
  chargeOption: chargeSchema.optional().nullable(),
  lastPayment: paymentSchema.optional().nullable()
});

export type VisitEx = z.infer<typeof visitExSchema>;
