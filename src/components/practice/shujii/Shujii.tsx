"use client";

import { useEffect, useState } from "react";
import {
  getClinicInfo,
  getShujiiMasterText,
  saveShujiiMasterText,
} from "@/lib/api";
import type { Patient } from "@/lib/models/patient";
import type { Op } from "@/lib/drawer/compiler/op";
import type { ShujiiDrawerData } from "@/lib/drawer/forms/shujii/shujii-drawer-data";
import { drawShujii } from "@/lib/drawer/forms/shujii/shujii-drawer";
import DrawerDialog from "@/lib/drawer/DrawerDialog";
import SelectPatientBySearchDialog from "@/components/practice/exam/SelectPatientBySearchDialog";
import VisitsView from "@/components/practice/refer/VisitsView";
import AppButton from "@/components/ui-app/AppButton";
import AppInput from "@/components/ui-app/AppInput";
import AppTextarea from "@/components/ui-app/AppTextarea";

interface ShujiiProps {
  isVisible: boolean;
}

export default function Shujii({ isVisible }: ShujiiProps) {
  const [patient, setPatient] = useState<Patient | null>(null);
  const [masterText, setMasterText] = useState("");
  const [dataMap, setDataMap] = useState<ShujiiDrawerData>({
    doctorName: "",
    clinicName: "",
    clinicAddress: "",
    phone: "",
    fax: "",
    detail: "",
  });
  const [printOps, setPrintOps] = useState<Op[] | null>(null);
  const [showPatientSearch, setShowPatientSearch] = useState(false);

  useEffect(() => {
    getClinicInfo().then((info) => {
      setDataMap((prev) => ({
        ...prev,
        doctorName: info.doctorName,
        clinicName: info.name,
        clinicAddress: info.address,
        phone: info.tel,
        fax: info.fax,
      }));
    });
  }, []);

  function handleSelectPatient(p: Patient) {
    setPatient(p);
    setShowPatientSearch(false);
    setDataMap((prev) => ({ ...prev, detail: "" }));
    getShujiiMasterText(p.patientId)
      .then((text) => setMasterText(text))
      .catch(() => setMasterText(""));
  }

  function handleClearPatient() {
    setPatient(null);
    setMasterText("");
    setDataMap((prev) => ({ ...prev, detail: "" }));
  }

  async function doSave() {
    if (!patient) return;
    await saveShujiiMasterText(patient.patientId, masterText);
    alert("保存しました。");
  }

  function doDisplay() {
    const ops = drawShujii(dataMap);
    setPrintOps(ops);
  }

  function updateData(key: keyof ShujiiDrawerData, value: string) {
    setDataMap((prev) => ({ ...prev, [key]: value }));
  }

  if (!isVisible) return null;

  return (
    <div className="flex items-start gap-3 flex-wrap">
      <div className="flex-1 min-w-0">
        <div className="flex flex-col gap-3">
          <div className="flex items-center gap-2">
            {patient == null ? (
              <AppButton size="sm" onClick={() => setShowPatientSearch(true)}>
                患者選択
              </AppButton>
            ) : (
              <AppButton size="sm" onClick={handleClearPatient}>
                患者終了
              </AppButton>
            )}
            {patient ? (
              <div>
                患者：({patient.patientId}) {patient.lastName}
                {patient.firstName}
              </div>
            ) : (
              <div>（患者未選択）</div>
            )}
          </div>

          <div>
            <AppTextarea
              size="sm"
              className="w-[720px] h-[300px]"
              value={masterText}
              onChange={(e) => setMasterText(e.target.value)}
            />
          </div>
          <div>
            <AppButton size="sm" onClick={() => void doSave()} disabled={!patient}>
              保存
            </AppButton>
          </div>

          <div className="flex flex-col gap-1 max-w-[600px]">
            <DataField label="doctorName" value={dataMap.doctorName ?? ""}
              onChange={(v) => updateData("doctorName", v)} />
            <DataField label="clinicName" value={dataMap.clinicName ?? ""}
              onChange={(v) => updateData("clinicName", v)} />
            <DataField label="clinicAddress" value={dataMap.clinicAddress ?? ""}
              onChange={(v) => updateData("clinicAddress", v)} />
            <DataField label="phone" value={dataMap.phone ?? ""}
              onChange={(v) => updateData("phone", v)} />
            <DataField label="fax" value={dataMap.fax ?? ""}
              onChange={(v) => updateData("fax", v)} />
            <div>
              <div className="text-sm font-bold">detail</div>
              <AppTextarea
                size="sm"
                className="w-[640px] h-[120px]"
                value={dataMap.detail ?? ""}
                onChange={(e) => updateData("detail", e.target.value)}
              />
            </div>
          </div>

          <div>
            <AppButton size="sm" onClick={doDisplay}>表示</AppButton>
          </div>
        </div>

        {showPatientSearch && (
          <SelectPatientBySearchDialog
            isOpen={true}
            onClose={() => setShowPatientSearch(false)}
            onSelect={(p) => handleSelectPatient(p)}
          />
        )}

        {printOps && (
          <DrawerDialog
            isOpen={true}
            ops={printOps}
            width={210}
            height={297}
            scale={1.5}
            kind="shujii"
            title="主治医意見書"
            onClose={() => setPrintOps(null)}
          />
        )}
      </div>
      <div className="w-[400px] shrink-0">
        <VisitsView patient={patient} />
      </div>
    </div>
  );
}

function DataField({
  label,
  value,
  onChange,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
}) {
  return (
    <div className="flex items-center gap-2">
      <div className="text-sm font-bold whitespace-nowrap min-w-[8em]">
        {label}
      </div>
      <AppInput size="sm" value={value} onChange={(e) => onChange(e.target.value)} />
    </div>
  );
}
