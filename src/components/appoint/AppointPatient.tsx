"use client";

import type { Appoint } from "@/lib/models/appoint";
import { parseAppointMemo } from "@/lib/appoint/appoint-memo";

interface AppointPatientProps {
  data: Appoint;
  onClick: (appoint: Appoint) => void;
}

export default function AppointPatient({ data, onClick }: AppointPatientProps) {
  const { memoString, tags } = parseAppointMemo(data.memo);
  return (
    <div
      className="cursor-pointer select-none"
      data-patient-id={data.patientId}
      onClick={(e) => {
        e.stopPropagation();
        onClick(data);
      }}
    >
      <div>
        {data.patientId > 0 && <>({data.patientId}) </>}
        <span>{data.patientName}</span>
        {memoString !== "" && <>（{memoString}）</>}
      </div>
      {tags.length > 0 && (
        <div>
          {tags.map((tag, i) => (
            <span key={i} className="mr-1">
              {tag}
            </span>
          ))}
        </div>
      )}
    </div>
  );
}
