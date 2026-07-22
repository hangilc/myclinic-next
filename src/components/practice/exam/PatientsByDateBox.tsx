"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { batchGetPatient, listVisitByDate } from "@/lib/api";
import type { Patient } from "@/lib/models/patient";
import { useExamDispatch, useExamState } from "./exam-state";
import { DateWrapper } from "@/lib/date-wrapper";
import EditableDate from "@/components/EditableDate";
import { cn } from "@/lib/utils";
import AppLink from "@/components/ui-app/AppLink";

interface PatientsByDateBoxProps {
  onClose: () => void;
}

export default function PatientsByDateBox({
  onClose
}: PatientsByDateBoxProps) {
  const dispatch = useExamDispatch();
  const { currentPatient } = useExamState();
  const today = useMemo(() => DateWrapper.today(), []);
  const [date, setDate] = useState(today);
  const [patients, setPatients] = useState<Patient[]>([]);
  const [selectedPatientId, setSelectedPatientId] = useState<number | null>(
    null
  );
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [showDate, setShowDate] = useState(false);

  const update = useCallback(async () => {
    setIsLoading(true);
    setError(null);
    try {
      const visits = await listVisitByDate(date.asSqlDate());
      const patientIds = visits.map((visit) => visit.patientId);
      const patientMap = await batchGetPatient(patientIds);
      const seen = new Set<number>();
      const uniquePatients: Patient[] = [];

      visits.forEach((visit) => {
        const patient = patientMap[visit.patientId];
        if (patient && !seen.has(patient.patientId)) {
          seen.add(patient.patientId);
          uniquePatients.push(patient);
        }
      });

      setPatients(uniquePatients);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load");
      setPatients([]);
    } finally {
      setIsLoading(false);
    }
  }, [date]);

  useEffect(() => {
    void update();
  }, [update]);


  return (
    <div className="border border-gray-400 rounded-md p-2.5">
      <div className="flex flex-col gap-3">
        <div className="flex items-center gap-2">
          <div className="font-bold">日付別患者</div>
          {(date.asSqlDate() !== today.asSqlDate() || showDate) && (
            <EditableDate variant="sm" date={date} onChange={setDate} />
          )}
        </div>

        <div className="flex flex-col mt-2">
          {isLoading ? (
            <div>Loading...</div>
          ) : error ? (
            <div className="text-[#e53e3e]">Error: {error}</div>
          ) : (
            patients.map((patient) => {
              const isCurrent = currentPatient?.patientId === patient.patientId;
              const label = `(${String(patient.patientId).padStart(4, "0")}) ${patient.lastName}${patient.firstName}`;
              return (
                <div
                  key={patient.patientId}
                  onClick={() => {
                    setSelectedPatientId(patient.patientId);
                    void dispatch({ type: "start-patient", patientId: patient.patientId, visitId: 0 });
                  }}
                  className={cn(
                    "cursor-pointer select-none hover:bg-gray-200",
                    isCurrent ? "font-bold" : "font-normal"
                  )}
                >
                  {label}
                </div>
              );
            })
          )}
        </div>

        <div className="flex items-center gap-3 pt-2 border-t">
          <AppLink onClick={() => setShowDate(!showDate)}>日付変更</AppLink>
          <AppLink onClick={update}>更新</AppLink>
          <AppLink onClick={onClose}>閉じる</AppLink>
        </div>
      </div>
    </div>
  );
}
