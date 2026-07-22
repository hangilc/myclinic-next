import { getPatient, getVisit, getVisitEx, listVisitIdByPatientAndMonth } from "@/lib/api";
import { DateWrapper } from "@/lib/date-wrapper";
import type { Visit } from "@/lib/models/visit";
import type { VisitEx } from "@/lib/models/visit-ex";
import { PatientMemoWrapper } from "@/lib/wrappers/patient-memo-wrapper";

export interface AdaptToCheckContext {
  countInThisMonth: (shinryouName: string) => Promise<number>;
  getMainDisease: () => Promise<string | undefined>;
}

export function createAdaptToCheckContext(visitId: number): AdaptToCheckContext {
  let visitPromise: Promise<Visit> | undefined;
  let visitsPromise: Promise<VisitEx[]> | undefined;

  function getVisitMemo(): Promise<Visit> {
    if (!visitPromise) {
      visitPromise = getVisit(visitId);
    }
    return visitPromise;
  }

  function getVisitsInThisMonth(): Promise<VisitEx[]> {
    if (!visitsPromise) {
      visitsPromise = (async () => {
        const visit = await getVisitMemo();
        const at = DateWrapper.from(visit.visitedAt);
        const ids = await listVisitIdByPatientAndMonth(
          visit.patientId,
          at.getYear(),
          at.getMonth(),
        );
        return Promise.all(ids.map((id) => getVisitEx(id)));
      })();
    }
    return visitsPromise;
  }

  async function countInThisMonth(shinryouName: string): Promise<number> {
    const visits = await getVisitsInThisMonth();
    let count = 0;
    for (const v of visits) {
      for (const s of v.shinryouList) {
        if (s.master.name === shinryouName) {
          count += 1;
        }
      }
    }
    return count;
  }

  async function getMainDisease(): Promise<string | undefined> {
    const visit = await getVisitMemo();
    const patient = await getPatient(visit.patientId);
    return new PatientMemoWrapper(patient.memo).getMainDisease();
  }

  return { countInThisMonth, getMainDisease };
}
