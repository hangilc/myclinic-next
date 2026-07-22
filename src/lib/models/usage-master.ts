import { z } from "zod";

export const usageMasterSchema = z.object({
  usage_code: z.string(),
  kubun_code: z.string(),
  kubun_name: z.string(),
  detail_kubun_code: z.string(),
  detail_kubun_name: z.string(),
  timing_code: z.string(),
  timing_name: z.string(),
  usage_name: z.string(),
  usage_code_kubun: z.string(),
  tonpuku_condition: z.string(),
  admin_timing: z.string(),
  admin_time: z.string(),
  admin_interval: z.string(),
  admin_location: z.string(),
  usage_kana: z.string()
});

export type UsageMaster = z.infer<typeof usageMasterSchema>;
