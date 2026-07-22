import { z } from "zod";

export const dxKasanAppliedSchema = z.object({
  validFrom: z.string(),
  level: z.number()
});

export type DxKasanApplied = z.infer<typeof dxKasanAppliedSchema>;

export function resolveDxKasanLevel(series: DxKasanApplied[], date: string): number | undefined {
  for (let spec of series) {
    if (spec.validFrom <= date) {
      if( spec.level <= 0 ){
        return undefined;
      }
      return spec.level;
    }
  }
  return undefined;
}
