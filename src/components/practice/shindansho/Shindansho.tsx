"use client";

import { useEffect, useState } from "react";
import { getClinicInfo } from "@/lib/api";
import type { Patient } from "@/lib/models/patient";
import type { ClinicInfo } from "@/lib/models/clinic-info";
import { DateWrapper } from "@/lib/date-wrapper";
import {
  drawShindansho,
  mkShindanshoDrawerData,
  type ShindanshoDrawerData,
} from "@/lib/drawer/forms/shindansho/shindansho-drawer";
import type { Op } from "@/lib/drawer/compiler/op";
import DrawerDialog from "@/lib/drawer/DrawerDialog";
import SelectPatientBySearchDialog from "@/components/practice/exam/SelectPatientBySearchDialog";
import AppButton from "@/components/ui-app/AppButton";
import AppInput from "@/components/ui-app/AppInput";
import AppLink from "@/components/ui-app/AppLink";
import AppTextarea from "@/components/ui-app/AppTextarea";

export default function Shindansho() {
  const [patient, setPatient] = useState<Patient | null>(null);
  const [data, setData] = useState<ShindanshoDrawerData>(mkShindanshoDrawerData());
  const [clinicInfo, setClinicInfoState] = useState<ClinicInfo | null>(null);
  const [showPatientSearch, setShowPatientSearch] = useState(false);
  const [printOps, setPrintOps] = useState<Op[] | null>(null);

  useEffect(() => {
    initClinicInfo();
    updateField("issue-date", DateWrapper.from(new Date()).format1());
  }, []);

  async function initClinicInfo() {
    const cl = await getClinicInfo();
    setClinicInfoState(cl);
    setData((prev) => ({
      ...prev,
      "postal-code": cl.postalCode,
      address: cl.address,
      phone: `Tel: ${cl.tel}`,
      fax: `Fax: ${cl.fax}`,
      "clinic-name": cl.name,
      "doctor-name": cl.doctorName,
    }));
  }

  function applyClinicInfo(d: ShindanshoDrawerData, cl: ClinicInfo): ShindanshoDrawerData {
    return {
      ...d,
      "postal-code": cl.postalCode,
      address: cl.address,
      phone: `Tel: ${cl.tel}`,
      fax: `Fax: ${cl.fax}`,
      "clinic-name": cl.name,
      "doctor-name": cl.doctorName,
    };
  }

  function updateField(key: keyof ShindanshoDrawerData, value: string) {
    setData((prev) => ({ ...prev, [key]: value }));
  }

  function handleSelectPatient(p: Patient) {
    setPatient(p);
    setShowPatientSearch(false);
    const bd = DateWrapper.from(p.birthday);
    let newData: ShindanshoDrawerData = {
      ...mkShindanshoDrawerData(),
      "patient-name": `${p.lastName} ${p.firstName}`,
      "birth-date": `${bd.getGengou()}${bd.getNen()}年${bd.getMonth()}月${bd.getDay()}日生`,
      "issue-date": DateWrapper.from(new Date()).format1(),
    };
    if (clinicInfo) {
      newData = applyClinicInfo(newData, clinicInfo);
    }
    setData(newData);
  }

  function doClear() {
    setPatient(null);
    setData(mkShindanshoDrawerData());
  }

  function doView() {
    const ops = drawShindansho(data);
    setPrintOps(ops);
  }

  function doRecord() {
    const s = JSON.stringify(data);
    navigator.clipboard.writeText(s);
    alert("クリップボードにコピーしました。");
  }

  async function doLoad() {
    try {
      const text = await navigator.clipboard.readText();
      const formData = JSON.parse(text) as ShindanshoDrawerData;
      setData(formData);
    } catch {
      alert("クリップボードの読み込みに失敗しました。");
    }
  }

  return (
    <div>
      <div className="flex flex-col gap-3">
        <div className="flex items-center gap-2">
          <AppButton size="sm" onClick={() => setShowPatientSearch(true)}>
            患者選択
          </AppButton>
          <AppLink
            className="text-sm"
            href="#"
            onClick={(e) => {
              e.preventDefault();
              doClear();
            }}
          >
            Clear
          </AppLink>
        </div>

        <div>
          {patient == null ? (
            <div className="text-sm">（患者未選択）</div>
          ) : (
            <div className="text-sm">
              患者：({patient.patientId}) {patient.lastName}
              {patient.firstName}
            </div>
          )}
        </div>

        <div className="grid grid-cols-[max-content_16em] gap-2 items-center">
          <div className="text-sm">patient-name</div>
          <AppInput size="sm" value={data["patient-name"]} onChange={(e) => updateField("patient-name", e.target.value)} />

          <div className="text-sm">birth-date</div>
          <AppInput size="sm" value={data["birth-date"]} onChange={(e) => updateField("birth-date", e.target.value)} />

          <div className="text-sm">diagnosis</div>
          <AppInput size="sm" value={data.diagnosis} onChange={(e) => updateField("diagnosis", e.target.value)} />

          <div className="text-sm">text</div>
          <AppTextarea
            size="sm"
            className="w-[26em] h-[4em] resize-y"
            value={data.text}
            onChange={(e) => updateField("text", e.target.value)}
          />

          <div className="text-sm">issue-date</div>
          <AppInput size="sm" value={data["issue-date"]} onChange={(e) => updateField("issue-date", e.target.value)} />

          <div className="text-sm">postal-code</div>
          <AppInput size="sm" value={data["postal-code"]} onChange={(e) => updateField("postal-code", e.target.value)} />

          <div className="text-sm">address</div>
          <AppInput size="sm" value={data.address} onChange={(e) => updateField("address", e.target.value)} />

          <div className="text-sm">phone</div>
          <AppInput size="sm" value={data.phone} onChange={(e) => updateField("phone", e.target.value)} />

          <div className="text-sm">fax</div>
          <AppInput size="sm" value={data.fax} onChange={(e) => updateField("fax", e.target.value)} />

          <div className="text-sm">clinic-name</div>
          <AppInput size="sm" value={data["clinic-name"]} onChange={(e) => updateField("clinic-name", e.target.value)} />

          <div className="text-sm">doctor-name</div>
          <AppInput size="sm" value={data["doctor-name"]} onChange={(e) => updateField("doctor-name", e.target.value)} />
        </div>

        <div className="flex items-center gap-2">
          <AppButton size="sm" onClick={doView}>
            表示
          </AppButton>
          <AppButton size="sm" variant="outline" onClick={doRecord}>
            クリップボードへコピー
          </AppButton>
          <AppButton size="sm" variant="outline" onClick={() => void doLoad()}>
            クリップボードからペースト
          </AppButton>
        </div>
      </div>

      {showPatientSearch && (
        <SelectPatientBySearchDialog
          isOpen={true}
          onClose={() => setShowPatientSearch(false)}
          onSelect={handleSelectPatient}
        />
      )}

      {printOps && (
        <DrawerDialog
          isOpen={true}
          ops={printOps}
          scale={2}
          title="診断書"
          onClose={() => setPrintOps(null)}
        />
      )}
    </div>
  );
}
