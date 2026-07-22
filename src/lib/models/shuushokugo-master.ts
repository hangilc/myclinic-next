import { z } from "zod";

export const shuushokugoMasterSchema = z.object({
  shuushokugocode: z.number(),
  name: z.string()
});

export type ShuushokugoMaster = z.infer<typeof shuushokugoMasterSchema>;
