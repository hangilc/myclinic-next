import {
  resolveByoumeiMasterByName,
  resolveShuushokugoMasterByName,
  enterDiseaseEx,
} from "@/lib/api";

export async function enterDiseaseByNames(
  patientId: number,
  at: string,
  diseaseName: string,
  adjNames: string[]
): Promise<number | string> {
  const byoumeicode = await resolveByoumeiMasterByName(diseaseName, at);
  if (byoumeicode == null) {
    return `不明な病名：${diseaseName}`;
  }
  const adjCodes: number[] = [];
  for (const adjName of adjNames) {
    const code = await resolveShuushokugoMasterByName(adjName);
    if (code == null) {
      return `不明な修飾語：${adjName}`;
    }
    adjCodes.push(code);
  }
  return await enterDiseaseEx({
    patientId,
    byoumeicode,
    startDate: at,
    adjCodes,
  });
}
