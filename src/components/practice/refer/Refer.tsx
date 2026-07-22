"use client";

import { useEffect, useState } from "react";
import { getClinicInfo, getConfig, setConfig } from "@/lib/api";
import type { Patient } from "@/lib/models/patient";
import { DateWrapper } from "@/lib/date-wrapper";
import type { ReferDrawerData } from "@/lib/drawer/forms/refer/refer-drawer-data";
import { drawRefer } from "@/lib/drawer/forms/refer/refer-drawer";
import type { Op } from "@/lib/drawer/compiler/op";
import DrawerDialog from "@/lib/drawer/DrawerDialog";
import SelectPatientBySearchDialog from "@/components/practice/exam/SelectPatientBySearchDialog";
import VisitsView from "@/components/practice/refer/VisitsView";
import AppButton from "@/components/ui-app/AppButton";
import AppInput from "@/components/ui-app/AppInput";
import AppLink from "@/components/ui-app/AppLink";
import AppTextarea from "@/components/ui-app/AppTextarea";
import { AppMenu, type AppMenuItem } from "@/components/ui-app/AppMenu";

interface ReferConfig {
  hospital: string;
  section: string;
  doctor: string;
}

const REFER_DRAWER_DATA_KEYS: (keyof ReferDrawerData)[] = [
  "title",
  "refer-hospital",
  "refer-doctor",
  "patient-name",
  "patient-info",
  "diagnosis",
  "content",
  "issue-date",
  "address",
  "clinic-name",
  "issuer-doctor-name",
];

function isReferDrawerData(value: unknown): value is ReferDrawerData {
  if (typeof value !== "object" || value === null) return false;
  const obj = value as Record<string, unknown>;
  return REFER_DRAWER_DATA_KEYS.every((key) => typeof obj[key] === "string");
}

export default function Refer() {
  const [patient, setPatient] = useState<Patient | null>(null);
  const [title, setTitle] = useState("紹介状");
  const [referHospital, setReferHospital] = useState("");
  const [referDoctor, setReferDoctor] = useState("");
  const [patientName, setPatientName] = useState("");
  const [patientInfo, setPatientInfo] = useState("");
  const [diagnosis, setDiagnosis] = useState("");
  const [content, setContent] = useState("");
  const [savedContent, setSavedContent] = useState("");
  const [issueDate, setIssueDate] = useState("");
  const [address, setAddress] = useState("");
  const [clinicName, setClinicName] = useState("");
  const [issuerDoctorName, setIssuerDoctorName] = useState("");
  const [referConfig, setReferConfig] = useState<ReferConfig[]>([]);
  const [showPatientSearch, setShowPatientSearch] = useState(false);
  const [printPages, setPrintPages] = useState<Op[][] | null>(null);

  useEffect(() => {
    initIssueDate();
    loadClinicInfo();
    loadConfig();
  }, []);

  function initIssueDate() {
    const today = DateWrapper.from(new Date());
    setIssueDate(
      `${today.getGengou()}${today.getNen()}年${today.getMonth()}月${today.getDay()}日`
    );
  }

  async function loadClinicInfo() {
    const cl = await getClinicInfo();
    setAddress(
      `${cl.postalCode}\n${cl.address}\n電話 ${cl.tel}\nＦＡＸ ${cl.fax}`
    );
    setClinicName(cl.name);
    setIssuerDoctorName(cl.doctorName);
  }

  async function loadConfig() {
    const cfg = (await getConfig("refer")) as ReferConfig[] | null;
    if (cfg != null) {
      setReferConfig(cfg);
    }
  }

  function initWithPatient(p: Patient) {
    setPatient(p);
    setShowPatientSearch(false);
    setPatientName(`患者：${p.lastName}${p.firstName}`);
    const bd = DateWrapper.from(p.birthday);
    const sex = p.sex === "M" ? "男" : "女";
    setPatientInfo(
      `${bd.getGengou()}${bd.getNen()}年${bd.getMonth()}月${bd.getDay()}日生、${bd.getAge()}才、${sex}性`
    );
  }

  function composeFormData(): ReferDrawerData {
    return {
      title,
      "refer-hospital": referHospital,
      "refer-doctor": referDoctor,
      "patient-name": patientName,
      "patient-info": patientInfo,
      diagnosis,
      content,
      "issue-date": issueDate,
      address,
      "clinic-name": clinicName,
      "issuer-doctor-name": issuerDoctorName,
    };
  }

  function loadFormData(formData: ReferDrawerData) {
    setTitle(formData.title);
    setReferHospital(formData["refer-hospital"]);
    setReferDoctor(formData["refer-doctor"]);
    setPatientName(formData["patient-name"]);
    setPatientInfo(formData["patient-info"]);
    setDiagnosis(formData.diagnosis);
    setContent(formData.content);
    setSavedContent(formData.content);
    setIssueDate(formData["issue-date"]);
    setAddress(formData.address);
    setClinicName(formData["clinic-name"]);
    setIssuerDoctorName(formData["issuer-doctor-name"]);
  }

  function doView() {
    const formData = composeFormData();
    let referDoctorValue = formData["refer-doctor"].trim();
    if (referDoctorValue === "") {
      referDoctorValue = "                      ";
    }
    referDoctorValue += " 先生御机下";
    const data = { ...formData, "refer-doctor": referDoctorValue };
    const pages = drawRefer(data);
    setPrintPages(pages);
  }

  function doClearPatient() {
    if (savedContent !== content) {
      if (!confirm("内容が変更されていますが、このまま終了しますか？")) {
        return;
      }
    }
    setPatient(null);
    setTitle("紹介状");
    setReferHospital("");
    setReferDoctor("");
    setPatientName("");
    setPatientInfo("");
    setDiagnosis("");
    setContent("");
    setSavedContent("");
    initIssueDate();
    loadClinicInfo();
  }

  async function doRecord() {
    const formData = composeFormData();
    const s = JSON.stringify(formData);
    if (!navigator.clipboard) {
      alert(`クリップボードに以下の内容をコピーできませんでした（not https access?）\n\n${s}`);
      setSavedContent(content);
      return;
    }
    try {
      await navigator.clipboard.writeText(s);
      setSavedContent(content);
      alert("クリップボードにコピーしました。");
    } catch {
      alert("クリップボードへのコピーに失敗しました。");
    }
  }

  async function doLoad() {
    let text: string;
    try {
      text = await navigator.clipboard.readText();
    } catch {
      alert("クリップボードの読み込みに失敗しました。");
      return;
    }
    let parsed: unknown;
    try {
      parsed = JSON.parse(text);
    } catch {
      alert("ペーストされたテキストの形式が正しくありません。");
      return;
    }
    if (!isReferDrawerData(parsed)) {
      alert("ペーストされたテキストの形式が正しくありません。");
      return;
    }
    loadFormData(parsed);
  }

  async function doSaveConfig(configs: ReferConfig[]) {
    await setConfig("refer", configs);
    setReferConfig(configs);
  }

  function handleConfigSelect(cfg: ReferConfig) {
    setReferHospital(cfg.hospital);
    setReferDoctor(
      [cfg.section, cfg.doctor].filter((s) => s !== "").join("、")
    );
  }

  const configMenuItems: AppMenuItem[] = referConfig.map((cfg) => ({
    label: `${cfg.hospital}：${cfg.section}：${cfg.doctor}`,
    onClick: () => handleConfigSelect(cfg),
  }));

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
              <AppButton size="sm" onClick={doClearPatient}>
                患者終了
              </AppButton>
            )}
            <AppLink
              className="text-sm"
              href="#"
              onClick={(e) => {
                e.preventDefault();
                void doSaveConfig(referConfig);
                alert("Config保存は未実装です。直接APIで設定してください。");
              }}
            >
              Config
            </AppLink>
            {patient && (
              <div className="text-sm">
                ({patient.patientId}) {patient.lastName}
                {patient.firstName}
              </div>
            )}
          </div>

          <div className="grid grid-cols-[auto_1fr] gap-2 items-center max-w-[900px]">
            <div className="text-sm">表題：</div>
            <AppInput size="sm" className="max-w-[8em]" value={title} onChange={(e) => setTitle(e.target.value)} />

            <div className="text-sm">医療機関</div>
            <div className="flex items-center gap-1">
              <AppInput size="sm" className="max-w-[32em]" value={referHospital} onChange={(e) => setReferHospital(e.target.value)} />
              {referConfig.length > 0 && (
                <AppMenu
                  side="bottom"
                  align="start"
                  items={configMenuItems}
                  trigger={
                    <button type="button" className="text-sm text-[#007bff] cursor-pointer outline-none">
                      ▼
                    </button>
                  }
                />
              )}
            </div>

            <div className="text-sm">医師</div>
            <div className="flex items-center gap-1">
              <AppInput size="sm" className="max-w-[32em]" value={referDoctor} onChange={(e) => setReferDoctor(e.target.value)} />
              <div className="text-sm whitespace-nowrap">先生御机下</div>
            </div>

            <div className="text-sm">患者氏名</div>
            <AppInput size="sm" className="max-w-[32em]" value={patientName} onChange={(e) => setPatientName(e.target.value)} />

            <div className="text-sm">患者情報</div>
            <AppInput size="sm" className="max-w-[32em]" value={patientInfo} onChange={(e) => setPatientInfo(e.target.value)} />

            <div className="text-sm">診断</div>
            <AppInput size="sm" className="max-w-[32em]" value={diagnosis} onChange={(e) => setDiagnosis(e.target.value)} />

            <div className="text-sm">内容</div>
            <AppTextarea size="sm" className="w-[40em] h-[14em]" value={content} onChange={(e) => setContent(e.target.value)} />

            <div className="text-sm">発行日</div>
            <AppInput size="sm" className="max-w-[32em]" value={issueDate} onChange={(e) => setIssueDate(e.target.value)} />

            <div className="text-sm">住所</div>
            <AppTextarea size="sm" className="w-[28em] h-[5.5em] resize-y" value={address} onChange={(e) => setAddress(e.target.value)} />

            <div className="text-sm">発行機関</div>
            <AppInput size="sm" className="max-w-[32em]" value={clinicName} onChange={(e) => setClinicName(e.target.value)} />

            <div className="text-sm">発行医師</div>
            <AppInput size="sm" className="max-w-[32em]" value={issuerDoctorName} onChange={(e) => setIssuerDoctorName(e.target.value)} />
          </div>

          <div className="flex items-center gap-2">
            <AppButton size="sm" onClick={doView}>
              表示
            </AppButton>
            <AppButton size="sm" variant="outline" onClick={() => void doRecord()}>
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
            onSelect={initWithPatient}
          />
        )}

        {printPages && (
          <DrawerDialog
            isOpen={true}
            pages={printPages}
            scale={2}
            kind="refer"
            title="紹介状"
            onClose={() => setPrintPages(null)}
          />
        )}
      </div>
      <div className="w-[400px] shrink-0">
        <VisitsView patient={patient} />
      </div>
    </div>
  );
}
