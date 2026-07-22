import type { DiseaseData } from "@/lib/models/disease-data";
import { DateWrapper } from "@/lib/date-wrapper";

const smallestPostfixCode = 8000;

export function diseaseFullName(data: DiseaseData): string {
  const pres: string[] = [];
  const posts: string[] = [];
  for (const adj of data.adjList) {
    if (adj.shuushokugoMaster.shuushokugocode < smallestPostfixCode) {
      pres.push(adj.shuushokugoMaster.name);
    } else {
      posts.push(adj.shuushokugoMaster.name);
    }
  }
  return pres.join("") + data.byoumeiMaster.name + posts.join("");
}

export function startDateRep(startDate: string): string {
  const dw = DateWrapper.fromSqlDate(startDate);
  return `${dw.getGengouAlpha()[0]}${dw.getNen()}.${dw.getMonth()}.${dw.getDay()}`;
}
