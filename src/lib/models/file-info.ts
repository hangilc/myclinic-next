import { z } from "zod";

export const fileInfoSchema = z.object({
  name: z.string(),
  createdAt: z.string(),
  size: z.number(),
});

export type FileInfo = z.infer<typeof fileInfoSchema>;
