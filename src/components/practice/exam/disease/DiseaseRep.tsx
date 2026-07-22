"use client";

import type { DiseaseData } from "@/lib/models/disease-data";
import { diseaseFullName, startDateRep } from "./disease-util";
import { DateWrapper } from "@/lib/date-wrapper";
import { endDisease } from "@/lib/api";
import { useDiseaseState, useDiseaseDispatch } from "./disease-state";
import AppLink from "@/components/ui-app/AppLink";

function calcDmSuspEndDate(
  disease: DiseaseData,
  checkingDate: string | null
): string | null {
  if (diseaseFullName(disease) !== "糖尿病の疑い") return null;
  if (!checkingDate) return null;
  const startDate = DateWrapper.fromSqlDate(disease.disease.startDate);
  const checking = DateWrapper.fromSqlDate(checkingDate);
  const endDate = startDate.incDay(7);
  if (checking.gt(endDate) && checking.ge(endDate.getFirstDayOfNextMonth())) {
    return endDate.asSqlDate();
  }
  return null;
}

interface DiseaseRepProps {
  disease: DiseaseData;
}

export default function DiseaseRep({ disease }: DiseaseRepProps) {
  const { checkingDate } = useDiseaseState();
  const dispatch = useDiseaseDispatch();
  const effectiveDate = checkingDate ?? DateWrapper.fromDate(new Date()).asSqlDate();
  const dmSuspEndDate = calcDmSuspEndDate(disease, effectiveDate);

  async function handleEndDm(e: React.MouseEvent) {
    e.stopPropagation();
    if (!dmSuspEndDate) return;
    await endDisease(disease.disease.diseaseId, dmSuspEndDate, "S");
    await dispatch({ type: "reload-current" });
  }

  return (
    <>
      <span>{diseaseFullName(disease)}</span>
      <span className="text-[#666]">({startDateRep(disease.disease.startDate)})</span>
      {dmSuspEndDate && (
        <>
          {" "}
          <AppLink className="text-sm" onClick={handleEndDm}>
            {dmSuspEndDate}に終了
          </AppLink>
        </>
      )}
    </>
  );
}
