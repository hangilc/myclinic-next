import { z } from "zod";

export const diseaseExampleSchema = z.object({
  byoumei: z.string().optional(),
  preAdjList: z.array(z.string()),
  postAdjList: z.array(z.string()),
});
// label field is ignored (not used)

export type DiseaseExample = z.infer<typeof diseaseExampleSchema>;

export function diseaseExampleRepr(ex: DiseaseExample): string {
  return [...ex.preAdjList, ex.byoumei ?? "", ...ex.postAdjList].join("");
}
