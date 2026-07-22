import type { DiseaseData } from "@/lib/models/disease-data";

export function diseaseDataToTuple(data: DiseaseData): [unknown, unknown, unknown[]] {
  const adjList = data.adjList.map((adj) => [adj.diseaseAdj, adj.shuushokugoMaster]);
  return [data.disease, data.byoumeiMaster, adjList];
}

export function diseaseDataListToTupleList(dataList: DiseaseData[]): unknown[][] {
  return dataList.map((data) => diseaseDataToTuple(data));
}
