"use client";

import type { Patient } from "@/lib/models/patient";
import PatientInfoBox from "./PatientInfoBox";

interface DupDetailProps {
  patient1: Patient;
  patient2: Patient;
  onMerged: () => void;
}

export default function DupDetail({
  patient1,
  patient2,
}: DupDetailProps) {
  return (
    <div className="mt-2">
      <div className="flex gap-4">
        <div className="flex-1">
          <div className="text-xs font-bold mb-1">患者1</div>
          <PatientInfoBox patient={patient1} />
        </div>
        <div className="flex-1">
          <div className="text-xs font-bold mb-1">患者2</div>
          <PatientInfoBox patient={patient2} />
        </div>
      </div>
      <div className="text-xs mt-2 text-gray-500">（統合機能は未実装）</div>
    </div>
  );
}
