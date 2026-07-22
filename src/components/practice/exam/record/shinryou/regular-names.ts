import { z } from "zod";
import { getConfig } from "@/lib/api";
import { conductKindSchema } from "@/lib/models/conduct-kind";

export const conductSpecSchema = z.object({
  kind: conductKindSchema,
  labelOption: z.string().optional(),
  shinryou: z.array(z.string()),
  drug: z.array(
    z.object({
      name: z.union([z.string(), z.number()]),
      amount: z.number(),
    }),
  ),
  kizai: z.array(z.object({ name: z.string(), amount: z.number() })),
});

export type ConductSpec = z.infer<typeof conductSpecSchema>;

export const regularNameSchema: z.ZodType<RegularName> = z.union([
  z.string(),
  z.object({ label: z.string(), name: z.string() }),
  z.object({ label: z.string(), conduct: conductSpecSchema }),
]);

export type RegularName =
  | string
  | {
      label: string;
      name: string;
    }
  | {
      label: string;
      conduct: ConductSpec;
    };

export const regularNamesSetSchema = z.object({
  left: z.array(regularNameSchema),
  right: z.array(regularNameSchema),
  bottom: z.array(regularNameSchema),
});

export type RegularNamesSet = z.infer<typeof regularNamesSetSchema>;

export const regularNamesEntrySchema = z.object({
  validFrom: z.string(),
  data: regularNamesSetSchema,
});

export type RegularNamesEntry = z.infer<typeof regularNamesEntrySchema>;

export const regularNamesSeriesSchema = z.array(regularNamesEntrySchema);

export const REGULAR_NAMES_CONFIG_KEY = "shinryou-regular-names";

const EMPTY_SET: RegularNamesSet = { left: [], right: [], bottom: [] };

export async function getRegularNames(at: string): Promise<RegularNamesSet> {
  const value = await getConfig(REGULAR_NAMES_CONFIG_KEY);
  if (value === null || value === undefined) {
    return EMPTY_SET;
  }
  const parsed = regularNamesSeriesSchema.safeParse(value);
  if (!parsed.success) {
    return EMPTY_SET;
  }
  for (const entry of parsed.data) {
    if (entry.validFrom <= at) {
      return entry.data;
    }
  }
  return EMPTY_SET;
}
