export interface DrugDisease {
  drugName: string;
  diseaseName: string;
  fix?: {
    pre: string[];
    name: string;
    post: string[];
  };
}

export interface DrugDiseaseFix {
  pre: string[];
  name: string;
  post: string[];
}

export function hasMatchingDrugDisease(
  drugName: string,
  diseaseNames: string[],
  drugDiseases: DrugDisease[]
): true | DrugDiseaseFix[] {
  const fixes: DrugDiseaseFix[] = [];
  for (const item of drugDiseases) {
    if (drugName.includes(item.drugName)) {
      for (const diseaseName of diseaseNames) {
        if (diseaseName.includes(item.diseaseName)) {
          return true;
        }
      }
      if (item.fix) {
        fixes.push(item.fix);
      }
    }
  }
  return fixes;
}

export function fixFullName(fix: DrugDiseaseFix): string {
  return [...fix.pre, fix.name, ...fix.post].join("");
}

export function parseDrugDiseases(raw: unknown): DrugDisease[] {
  if (!Array.isArray(raw)) return [];
  return raw.filter(
    (item): item is DrugDisease =>
      typeof item === "object" &&
      item !== null &&
      typeof item.drugName === "string" &&
      typeof item.diseaseName === "string"
  );
}
