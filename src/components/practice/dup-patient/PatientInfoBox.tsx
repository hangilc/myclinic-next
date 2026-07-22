"use client";

import { useEffect, useState } from "react";
import type { Patient } from "@/lib/models/patient";
import {
  countVisitByPatient,
  listCurrentDiseaseEx,
  listVisitByPatientReverse,
  searchAppointByPatientId,
} from "@/lib/api";
import { DateWrapper } from "@/lib/date-wrapper";

interface PatientInfoBoxProps {
  patient: Patient;
}

export default function PatientInfoBox({ patient }: PatientInfoBoxProps) {
  const [visitCount, setVisitCount] = useState(0);
  const [lastVisitDate, setLastVisitDate] = useState<string | null>(null);
  const [diseaseCount, setDiseaseCount] = useState(0);
  const [appointCount, setAppointCount] = useState(0);

  useEffect(() => {
    const pid = patient.patientId;
    countVisitByPatient(pid).then(setVisitCount);
    listVisitByPatientReverse(pid, 0, 1).then((visits) => {
      if (visits.length > 0) {
        setLastVisitDate(
          DateWrapper.from(visits[0].visitedAt).format1()
        );
      } else {
        setLastVisitDate(null);
      }
    });
    listCurrentDiseaseEx(pid).then((d) => setDiseaseCount(d.length));
    searchAppointByPatientId(pid).then((a) => setAppointCount(a.length));
  }, [patient.patientId]);

  const birthday = DateWrapper.from(patient.birthday);

  return (
    <div className="border rounded-md p-2">
      <div className="flex flex-col gap-1">
        <div className="text-sm font-bold">
          ({patient.patientId}) {patient.lastName}
          {patient.firstName}
        </div>
        <div className="text-xs">
          よみ：{patient.lastNameYomi}
          {patient.firstNameYomi}
        </div>
        <div className="text-xs">生年月日：{birthday.format1()}</div>
        <div className="text-xs">診察回数：{visitCount}</div>
        {lastVisitDate && <div className="text-xs">最終診察：{lastVisitDate}</div>}
        <div className="text-xs">病名数：{diseaseCount}</div>
        <div className="text-xs">予約数：{appointCount}</div>
      </div>
    </div>
  );
}
