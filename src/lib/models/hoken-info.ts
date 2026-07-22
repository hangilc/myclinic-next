import { z } from "zod";
import { kouhiSchema } from "@/lib/models/kouhi";
import { koukikoureiSchema } from "@/lib/models/koukikourei";
import { roujinSchema } from "@/lib/models/roujin";
import { shahokokuhoSchema } from "@/lib/models/shahokokuho";

export const hokenInfoSchema = z.object({
  shahokokuho: shahokokuhoSchema.optional(),
  roujin: roujinSchema.optional(),
  koukikourei: koukikoureiSchema.optional(),
  kouhiList: z.array(kouhiSchema).optional().default([])
});

export type HokenInfo = z.infer<typeof hokenInfoSchema>;
