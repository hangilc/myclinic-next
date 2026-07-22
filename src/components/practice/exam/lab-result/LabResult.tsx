"use client";

import { useState } from "react";
import { getPatient } from "@/lib/api";
import { useExamDispatch } from "../exam-state";
import AppButton from "@/components/ui-app/AppButton";
import AppLink from "@/components/ui-app/AppLink";
import AppTextarea from "@/components/ui-app/AppTextarea";

interface KensaData {
  name: string;
  patientId: number;
  text: string;
}

interface LabResultProps {
  onClose: () => void;
}

function parseKensa(t: string): KensaData[] {
  const parts = t.split(/[\r\n]+(?=\d+)/g).filter((s) => s.trim() !== "");
  const result: KensaData[] = [];
  for (const part of parts) {
    const m = part.match(/^(\d+)\s+(\d{4}\/\d{2}\/\d{2})\s+(.+)[\r\n]/);
    if (!m) {
      alert(`Invalid kensa data: ${part}`);
      return [];
    }
    const patientId = parseInt(m[1]);
    const name = m[3];
    result.push({ name, patientId, text: part });
  }
  return result;
}

export default function LabResult({ onClose }: LabResultProps) {
  const dispatch = useExamDispatch();
  const [showInput, setShowInput] = useState(true);
  const [inputText, setInputText] = useState("");
  const [dataList, setDataList] = useState<KensaData[]>([]);
  const [selectedPatientId, setSelectedPatientId] = useState(-1);

  function doLoad() {
    const parsed = parseKensa(inputText);
    if (parsed.length > 0) {
      setDataList(parsed);
      setShowInput(false);
    }
  }

  async function openPatient(data: KensaData) {
    await dispatch({ type: "set-kensa-data", data: { patientId: data.patientId, text: data.text } });
    const patient = await getPatient(data.patientId);
    const visitId = 0;
    await dispatch({ type: "start-patient", patientId: patient.patientId, visitId });
    setSelectedPatientId(data.patientId);
  }

  return (
    <div className="border border-[gray] rounded-md p-2.5">
      <div className="font-bold">検査結果</div>
      <div className="mt-1">
        <AppLink className="text-sm" onClick={() => setShowInput((v) => !v)}>結果ロード</AppLink>
      </div>
      {showInput && (
        <div className="mt-1">
          <AppTextarea
            className="text-xs h-[200px]"
            value={inputText}
            onChange={(e) => setInputText(e.target.value)}
          />
          <AppButton size="sm" className="mt-1" onClick={doLoad}>ロード</AppButton>
        </div>
      )}
      {dataList.length > 0 && (
        <div className="mt-2">
          {dataList.map((data, i) => (
            <div
              key={i}
              className={
                data.patientId === selectedPatientId
                  ? "font-bold border border-[blue] rounded-[3px] p-0.5 my-[3px]"
                  : undefined
              }
            >
              <AppLink className="text-sm" onClick={() => void openPatient(data)}>
                {data.name}
              </AppLink>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
