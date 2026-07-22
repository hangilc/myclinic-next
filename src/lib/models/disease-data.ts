import { z } from "zod";

import { byoumeiMasterSchema } from "@/lib/models/byoumei-master";
import { diseaseAdjSchema } from "@/lib/models/disease-adj";
import { diseaseSchema } from "@/lib/models/disease";
import { shuushokugoMasterSchema } from "@/lib/models/shuushokugo-master";

export const diseaseAdjExSchema = z.object({
  diseaseAdj: diseaseAdjSchema,
  shuushokugoMaster: shuushokugoMasterSchema
});

export const diseaseDataSchema = z.object({
  disease: diseaseSchema,
  byoumeiMaster: byoumeiMasterSchema,
  adjList: z.array(diseaseAdjExSchema)
});

export type DiseaseAdjEx = z.infer<typeof diseaseAdjExSchema>;
export type DiseaseData = z.infer<typeof diseaseDataSchema>;
