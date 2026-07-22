import { z } from "zod";

export const conductSchema = z.object({
  conductId: z.number(),
  visitId: z.number(),
  kindStore: z.number()
});

export type Conduct = z.infer<typeof conductSchema>;
