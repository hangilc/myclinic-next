import { z } from "zod";

export const gazouLabelSchema = z.object({
  conductId: z.number(),
  label: z.string()
});

export type GazouLabel = z.infer<typeof gazouLabelSchema>;
