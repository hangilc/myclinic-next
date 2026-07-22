"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { Op } from "@/lib/drawer/compiler/op";
import type { Patient } from "@/lib/models/patient";
import type { ClinicInfo } from "@/lib/models/clinic-info";
import {
  getClinicInfo,
  getRyouyouKeikakushoMasterText,
  saveRyouyouKeikakushoMasterText,
  createPdfFile,
  uploadPatientImage,
} from "@/lib/api";
import { portalTmpFileUrl } from "@/lib/denshi-shohou/presc-api";
import { DateWrapper } from "@/lib/date-wrapper";
import {
  mkFormData,
  effectiveFormDataOf,
  getMostRecent,
  updateByPartial,
  type FormData,
} from "@/lib/ryouyou-keikakusho/form-data";
import {
  mkRyouyouKeikakushoData,
  type RyouyouKeikakushoData,
} from "@/lib/drawer/forms/ryouyou-keikakusho/ryouyou-keikakusho-data";
import { drawRyouyouKeikakusho202606 } from "@/lib/drawer/forms/ryouyou-keikakusho/ryouyou-keikakusho-2026-06";
import DrawerDialog from "@/lib/drawer/DrawerDialog";
import SelectPatientBySearchDialog from "@/components/practice/exam/SelectPatientBySearchDialog";
import { useExamState } from "@/components/practice/exam/exam-state";
import AppButton from "@/components/ui-app/AppButton";
import AppInput from "@/components/ui-app/AppInput";
import AppLink from "@/components/ui-app/AppLink";
import AppTextarea from "@/components/ui-app/AppTextarea";

// ---- adapt helpers ----

function adaptShokujiChecks(fd: FormData) {
  const c = fd.shokujiChecks;
  const im = fd.immediates;
  if (!c["juuten-食事-外食の際の注意事項-mark"]) c["juuten-食事-外食の際の注意事項-mark"] = im["juuten-食事-外食の際の注意事項"] !== "";
  if (!c["juuten-食事-節酒-mark"]) c["juuten-食事-節酒-mark"] = im["juuten-食事-節酒"] !== "" || im["juuten-食事-節酒-回"] !== "";
  if (!c["juuten-食事-間食-mark"]) c["juuten-食事-間食-mark"] = im["juuten-食事-間食"] !== "" || im["juuten-食事-間食-回"] !== "";
  if (!c["juuten-食事-食べ方-mark"]) c["juuten-食事-食べ方-mark"] = fd.shokujiYukkuri || im["juuten-食事-食べ方"] !== "";
  if (!fd.shokujiCheck) fd.shokujiCheck = Object.values(c).some(Boolean);
}

function adaptUndouChecks(fd: FormData) {
  const c = fd.undouChecks;
  const im = fd.immediates;
  if (!c["juuten-運動-種類-mark"]) c["juuten-運動-種類-mark"] = fd.undouWalking || im["juuten-運動-種類"] !== "" || im["juuten-運動-時間"] !== "" || fd.undouEveryDay || im["juuten-運動-頻度"] !== "" || fd.undouIntensityBreath || im["juuten-運動-強度-脈拍"] !== "" || im["juuten-運動-強度-その他"] !== "";
  if (!c["juuten-運動-活動量-mark"]) c["juuten-運動-活動量-mark"] = im["juuten-運動-活動量"] !== "";
  if (!c["juuten-運動-注意事項-mark"]) c["juuten-運動-注意事項-mark"] = im["juuten-運動-注意事項"] !== "";
  if (!fd.undouCheck) fd.undouCheck = Object.values(c).some(Boolean);
}

function adaptTabakoChecks(fd: FormData) {
  if (!fd.tabakoCheck) fd.tabakoCheck = Object.values(fd.tabakoChecks).some(Boolean);
}

function adaptSonotaChecks(fd: FormData) {
  if (!fd.sonotaChecks["juuten-その他-その他-mark"]) fd.sonotaChecks["juuten-その他-その他-mark"] = fd.immediates["juuten-その他-その他"] !== "";
  if (!fd.sonotaCheck) fd.sonotaCheck = Object.values(fd.sonotaChecks).some(Boolean);
}

function adaptKensaChecks(fd: FormData) {
  const c = fd.kensaChecks;
  const im = fd.immediates;
  if (!c["kensa-血糖-食後-mark"]) c["kensa-血糖-食後-mark"] = im["kensa-血糖-食後"] !== "";
  if (!c["kensa-血糖-mark"]) c["kensa-血糖-mark"] = c["kensa-血糖-空腹時-mark"] || c["kensa-血糖-随時-mark"] || c["kensa-血糖-食後-mark"] || im["kensa-血糖-値"] !== "";
  if (!c["kensa-HbA1c-mark"]) c["kensa-HbA1c-mark"] = im["kensa-HbA1c"] !== "";
  if (!c["kensa-総コレステロール-mark"]) c["kensa-総コレステロール-mark"] = im["kensa-総コレステロール"] !== "";
  if (!c["kensa-中性脂肪-mark"]) c["kensa-中性脂肪-mark"] = im["kensa-中性脂肪"] !== "";
  if (!c["kensa-ＨＤＬコレステロール-mark"]) c["kensa-ＨＤＬコレステロール-mark"] = im["kensa-ＨＤＬコレステロール"] !== "";
  if (!c["kensa-ＬＤＬコレステロール-mark"]) c["kensa-ＬＤＬコレステロール-mark"] = im["kensa-ＬＤＬコレステロール"] !== "";
  if (!c["kensa-血液検査項目-その他-mark"]) c["kensa-血液検査項目-その他-mark"] = im["kensa-血液検査項目-その他"] !== "";
  if (!c["kensa-栄養状態-mark"]) c["kensa-栄養状態-mark"] = c["kensa-栄養状態-低栄養状態の恐れ"] || c["kensa-栄養状態-良好"] || c["kensa-栄養状態-肥満"];
  if (!c["kensa-その他-その他-mark"]) c["kensa-その他-その他-mark"] = im["kensa-その他-その他"] !== "";
}

function adaptAllChecks(fd: FormData) {
  adaptShokujiChecks(fd);
  adaptUndouChecks(fd);
  adaptTabakoChecks(fd);
  adaptSonotaChecks(fd);
  adaptKensaChecks(fd);
}

const DEFAULT行動目標 = "現在の食事、運動を継続する。現在の処方の服用を継続する。";

function adaptDiabetes(fd: FormData) {
  if (fd.diseaseDiabetes) {
    if (fd.immediates["mokuhyou-HbA1c"] === "") fd.immediates["mokuhyou-HbA1c"] = "7.0";
    const t = fd.immediates["mokuhyou-達成目標"] ?? "";
    const m = "HbA1c の値を 7.0 以下にコントロールする。";
    if (t.indexOf(m) < 0) fd.immediates["mokuhyou-達成目標"] = `${t}${m}`;
    if (fd.immediates["mokuhyou-行動目標"] === "") fd.immediates["mokuhyou-行動目標"] = DEFAULT行動目標;
    adaptAllChecks(fd);
  } else {
    fd.immediates["mokuhyou-HbA1c"] = "";
  }
}

function adaptHypertension(fd: FormData) {
  if (fd.diseaseHypertension) {
    if (fd.immediates["mokuhyou-BP"] === "") fd.immediates["mokuhyou-BP"] = "130/80";
    const t = fd.immediates["mokuhyou-達成目標"] ?? "";
    const m = "血圧の平均を 130/80 以下にコントロールする。";
    if (t.indexOf(m) < 0) fd.immediates["mokuhyou-達成目標"] = `${t}${m}`;
    if (fd.immediates["mokuhyou-行動目標"] === "") fd.immediates["mokuhyou-行動目標"] = DEFAULT行動目標;
    fd.shokujiChecks["juuten-食事-食塩・調味料を控える-mark"] = true;
    adaptAllChecks(fd);
  } else {
    fd.immediates["mokuhyou-BP"] = "";
  }
}

function adaptHyperlipidemia(fd: FormData) {
  if (fd.diseaseHyperlipidemia) {
    const t = fd.immediates["mokuhyou-達成目標"] ?? "";
    const m = "ＬＤＬコレステロールの値を 140 以下にコントロールする。";
    if (t.indexOf(m) < 0) fd.immediates["mokuhyou-達成目標"] = `${t}${m}`;
    if (fd.immediates["mokuhyou-行動目標"] === "") fd.immediates["mokuhyou-行動目標"] = DEFAULT行動目標;
    adaptAllChecks(fd);
  }
}

// ---- populate helpers ----

function populateDrawerData(fd: FormData, patient: Patient | undefined, clinicInfo: ClinicInfo | undefined): RyouyouKeikakushoData {
  const data = mkRyouyouKeikakushoData();
  if (clinicInfo) data["医師氏名"] = clinicInfo.doctorName;
  // issue date
  if (/^\d{4}-\d{2}-\d{2}$/.test(fd.issueDate)) {
    const d = DateWrapper.from(fd.issueDate);
    data["issue-year"] = d.getYear().toString();
    data["issue-month"] = d.getMonth().toString();
    data["issue-day"] = d.getDay().toString();
  }
  data["issue-times"] = fd.immediates["issue-times"] || "1";
  // patient
  if (patient) {
    data["patient-name"] = `${patient.lastName}${patient.firstName}`;
    if (patient.sex === "M") { data["patient-sex-male"] = "1"; } else { data["patient-sex-female"] = "1"; }
    const bd = DateWrapper.from(patient.birthday);
    switch (bd.getGengou()) {
      case "明治": data["birthdate-gengou-meiji"] = "1"; break;
      case "大正": data["birthdate-gengou-taishou"] = "1"; break;
      case "昭和": data["birthdate-gengou-shouwa"] = "1"; break;
      case "平成": data["birthdate-gengou-heisei"] = "1"; break;
      case "令和": data["birthdate-gengou-reiwa"] = "1"; break;
    }
    data["birthdate-nen"] = bd.getNen().toString();
    data["birthdate-month"] = bd.getMonth().toString();
    data["birthdate-day"] = bd.getDay().toString();
    data["patient-age"] = bd.getAgeAt(fd.issueDate || new Date()).toString();
  }
  // diseases
  data["disease-diabetes"] = fd.diseaseDiabetes ? "1" : "";
  data["disease-hypertension"] = fd.diseaseHypertension ? "1" : "";
  data["disease-hyperlipidemia"] = fd.diseaseHyperlipidemia ? "1" : "";
  // mokuhyou marks
  data["mokuhyou-体重-mark"] = fd.immediates["mokuhyou-体重"] !== "" ? "1" : "";
  data["mokuhyou-BMI-mark"] = fd.immediates["mokuhyou-BMI"] !== "" ? "1" : "";
  data["mokuhyou-BP-mark"] = fd.immediates["mokuhyou-BP"] !== "" ? "1" : "";
  data["mokuhyou-HbA1c-mark"] = fd.immediates["mokuhyou-HbA1c"] !== "" ? "1" : "";
  // checkboxes
  if (fd.shokujiCheck) data["juuten-食事-mark"] = "1";
  for (const [k, v] of Object.entries(fd.shokujiChecks)) { if (v && k in data) (data as unknown as Record<string, string>)[k] = "1"; }
  if (fd.shokujiYukkuri) data["juuten-食事-食べ方-ゆっくり食べる"] = "1";
  if (fd.undouCheck) data["juuten-運動-mark"] = "1";
  for (const [k, v] of Object.entries(fd.undouChecks)) { if (v && k in data) (data as unknown as Record<string, string>)[k] = "1"; }
  if (fd.undouWalking) data["juuten-運動-ウォーキング-mark"] = "1";
  if (fd.undouEveryDay) data["juuten-運動-ほぼ毎日"] = "1";
  if (fd.undouIntensityBreath) data["juuten-運動-息がはずむが会話が可能な強さ"] = "1";
  if (fd.tabakoCheck) data["juuten-たばこ-mark"] = "1";
  for (const [k, v] of Object.entries(fd.tabakoChecks)) { if (v && k in data) (data as unknown as Record<string, string>)[k] = "1"; }
  if (fd.sonotaCheck) data["juuten-その他-mark"] = "1";
  for (const [k, v] of Object.entries(fd.sonotaChecks)) { if (v && k in data) (data as unknown as Record<string, string>)[k] = "1"; }
  for (const [k, v] of Object.entries(fd.kensaChecks)) { if (v && k in data) (data as unknown as Record<string, string>)[k] = "1"; }
  if (fd.kensaDate) {
    const kd = DateWrapper.from(fd.kensaDate);
    data["kensa-採血日-月"] = kd.getMonth().toString();
    data["kensa-採血日-日"] = kd.getDay().toString();
  }
  // immediates
  for (const [k, v] of Object.entries(fd.immediates)) { if (k in data && v !== undefined) (data as unknown as Record<string, string>)[k] = v; }
  if (fd.mode === "keizoku") data["患者署名省略-mark"] = "1";
  data["初回-mark"] = fd.mode === "shokai" ? "1" : "";
  data["継続-mark"] = fd.mode === "keizoku" ? "1" : "";
  return data;
}

// ---- store item type ----

interface StoreItem { id: number; formData: Partial<FormData>; }

// ---- component ----

interface RyouyouKeikakushoProps {
  isVisible?: boolean;
}

export default function RyouyouKeikakusho({ isVisible }: RyouyouKeikakushoProps) {
  const examState = useExamState();
  const [patient, setPatientState] = useState<Patient | undefined>();
  const patientRef = useRef<Patient | undefined>(undefined);
  function setPatient(p: Patient | undefined) {
    patientRef.current = p;
    setPatientState(p);
  }
  const [clinicInfo, setClinicInfo] = useState<ClinicInfo | undefined>();
  const [fd, setFd] = useState<FormData>(mkFormData());
  const [stores, setStores] = useState<StoreItem[]>([]);
  const [storesId, setStoresId] = useState(-1);
  const [storesVisible, setStoresVisible] = useState(false);
  const [serialId, setSerialId] = useState(0);
  const [showPatientSearch, setShowPatientSearch] = useState(false);
  const [printState, setPrintState] = useState<{ ops: Op[] } | null>(null);

  useEffect(() => { void getClinicInfo().then(setClinicInfo); }, []);

  useEffect(() => {
    if (isVisible && examState.currentPatient) {
      void handleSelectPatient(examState.currentPatient);
    }
  }, [isVisible]);

  const update = useCallback((fn: (draft: FormData) => void) => {
    setFd(prev => { const next = { ...prev, shokujiChecks: { ...prev.shokujiChecks }, undouChecks: { ...prev.undouChecks }, tabakoChecks: { ...prev.tabakoChecks }, sonotaChecks: { ...prev.sonotaChecks }, kensaChecks: { ...prev.kensaChecks }, immediates: { ...prev.immediates } }; fn(next); return next; });
  }, []);

  function initWithStores(items: Partial<FormData>[]) {
    let nextId = serialId;
    const buf = items.map(f => ({ id: ++nextId, formData: f }));
    setSerialId(nextId);
    setStores(buf);
    const last = getMostRecent(items);
    const newFd = updateByPartial(mkFormData(), last ?? {});
    newFd.mode = last ? "keizoku" : "shokai";
    newFd.issueDate = DateWrapper.fromDate(new Date()).asSqlDate();
    newFd.immediates["issue-times"] = (items.length + 1).toString();
    setFd(newFd);
    setStoresId(-1);
    setStoresVisible(items.length > 0);
  }

  async function handleSelectPatient(p: Patient) {
    setPatient(p);
    try {
      const raw = await getRyouyouKeikakushoMasterText(p.patientId);
      initWithStores(Array.isArray(raw) ? raw as Partial<FormData>[] : []);
    } catch { initWithStores([]); }
  }

  function handleClearPatient() {
    setPatient(undefined);
    initWithStores([]);
  }

  function createOps(): Op[] {
    const data = populateDrawerData(fd, patient, clinicInfo);
    return drawRyouyouKeikakusho202606(data);
  }

  function handleDisp() { setPrintState({ ops: createOps() }); }

  async function handleFreshSave() {
    if (!patient) return;
    const eff = effectiveFormDataOf(fd);
    let nextId = serialId + 1;
    setSerialId(nextId);
    const newStores = [{ id: nextId, formData: eff }, ...stores];
    setStores(newStores);
    setStoresId(nextId);
    setStoresVisible(true);
    await saveRyouyouKeikakushoMasterText(patient.patientId, newStores.map(s => s.formData));
  }

  async function handleUpdateSave() {
    if (storesId <= 0 || !patient) { alert("選択されていないので、更新保存できません。"); return; }
    const eff = effectiveFormDataOf(fd);
    const newStores = stores.map(s => s.id === storesId ? { ...s, formData: eff } : s);
    setStores(newStores);
    await saveRyouyouKeikakushoMasterText(patient.patientId, newStores.map(s => s.formData));
  }

  function handleSelectStore(id: number) {
    const item = stores.find(s => s.id === id);
    if (item) { setFd(updateByPartial(mkFormData(), item.formData)); setStoresId(id); }
  }

  async function handleDeleteStore(id: number) {
    if (!patient || !confirm("この療養計画書の記録を削除していいですか？")) return;
    const newStores = stores.filter(s => s.id !== id);
    setStores(newStores);
    await saveRyouyouKeikakushoMasterText(patient.patientId, newStores.map(s => s.formData));
    if (storesId === id) { initWithStores(newStores.map(s => s.formData)); }
  }

  async function handleShowPdf(id: number) {
    if (!patient) return;
    const item = stores.find(s => s.id === id);
    if (!item) return;
    const data = populateDrawerData(updateByPartial(mkFormData(), item.formData), patient, clinicInfo);
    const ops = drawRyouyouKeikakusho202606(data);
    const ts = DateWrapper.fromDate(new Date()).getTimeStamp();
    const filename = `${patient.patientId}-ryouyou-keikaku-${ts}.pdf`;
    await createPdfFile(ops, "A4", filename);
    const result = await fetch(portalTmpFileUrl(filename));
    if (result.ok) {
      const buf = await result.arrayBuffer();
      const formData = new FormData();
      formData.append("uploadfile-1", new Blob([buf], { type: "application/pdf" }), filename);
      await uploadPatientImage(patient.patientId, formData);
      alert(`PDF saved as ${filename}`);
    }
  }

  // ---- shorthand for checkbox + adapt ----
  function chk(checked: boolean, onChange: () => void) { return <input type="checkbox" checked={checked} onChange={onChange} />; }
  const inp = "inline-block";

  return (
    <div>
      <div className="flex items-center gap-2 mb-2 flex-wrap">
        {!patient ? (
          <>
            <AppButton size="sm" onClick={() => setShowPatientSearch(true)}>患者選択</AppButton>
            {examState.currentPatient && (
              <AppButton size="sm" variant="outline" onClick={() => void handleSelectPatient(examState.currentPatient!)}>
                現在の患者
              </AppButton>
            )}
          </>
        ) : (
          <AppButton size="sm" onClick={handleClearPatient}>患者終了</AppButton>
        )}
        <AppButton size="sm" onClick={handleDisp}>表示</AppButton>
        {patient && <AppButton size="sm" onClick={() => void handleFreshSave()}>新規保存</AppButton>}
        {storesId > 0 && <AppButton size="sm" onClick={() => void handleUpdateSave()}>更新保存</AppButton>}
        {stores.length > 0 && <AppButton size="sm" onClick={() => setStoresVisible(v => !v)}>履歴</AppButton>}
      </div>

      {patient && <div className="text-sm mb-2">({patient.patientId}) {patient.lastName} {patient.firstName}</div>}

      {showPatientSearch && (
        <SelectPatientBySearchDialog
          isOpen={showPatientSearch}
          onClose={() => setShowPatientSearch(false)}
          onSelect={(p) => { void handleSelectPatient(p); setShowPatientSearch(false); }}
        />
      )}

      {storesVisible && stores.length > 0 && (
        <div className="border border-gray-300 p-2 mb-2 max-w-[600px] text-sm">
          <div className="flex flex-col gap-1">
            {stores.map(s => (
              <div key={s.id} className="flex items-center gap-2">
                <span className={s.id === storesId ? "font-bold" : "font-normal"}>{s.formData.issueDate}</span>
                <AppLink onClick={() => handleSelectStore(s.id)}>選択</AppLink>
                <AppLink onClick={() => void handleDeleteStore(s.id)}>削除</AppLink>
                <AppLink onClick={() => void handleShowPdf(s.id)}>PDF保存</AppLink>
              </div>
            ))}
          </div>
        </div>
      )}

      <div className="border border-gray-300 p-3 max-w-[640px] text-sm">
        <div className="flex flex-col gap-2">
          {/* mode */}
          <div className="flex items-center gap-3">
            <label><input type="radio" checked={fd.mode === "shokai"} onChange={() => update(d => { d.mode = "shokai"; })} /> 初回</label>
            <label><input type="radio" checked={fd.mode === "keizoku"} onChange={() => update(d => { d.mode = "keizoku"; })} /> 継続</label>
          </div>
          {/* issue date */}
          <div className="flex items-center gap-2">
            <span>発行日：</span>
            <AppInput size="sm" className={`${inp} w-[10em]`} value={fd.issueDate} onChange={e => update(d => { d.issueDate = e.target.value; })} />
          </div>
          {/* diseases */}
          <div className="flex items-center gap-3">
            <span>主病：</span>
            {chk(fd.diseaseDiabetes, () => update(d => { d.diseaseDiabetes = !d.diseaseDiabetes; adaptDiabetes(d); }))} <span>糖尿病</span>
            {chk(fd.diseaseHypertension, () => update(d => { d.diseaseHypertension = !d.diseaseHypertension; adaptHypertension(d); }))} <span>高血圧</span>
            {chk(fd.diseaseHyperlipidemia, () => update(d => { d.diseaseHyperlipidemia = !d.diseaseHyperlipidemia; adaptHyperlipidemia(d); }))} <span>高脂血症</span>
          </div>
          {/* mokuhyou */}
          <div>
            <div className="font-bold">【目標】</div>
            <div className="flex flex-wrap gap-2 ml-4 leading-[2]">
              <span>体重：<AppInput size="sm" className={`${inp} w-[5em]`} value={fd.immediates["mokuhyou-体重"]} onChange={e => update(d => { d.immediates["mokuhyou-体重"] = e.target.value; })} /> kg</span>
              <span>BMI：<AppInput size="sm" className={`${inp} w-[5em]`} value={fd.immediates["mokuhyou-BMI"]} onChange={e => update(d => { d.immediates["mokuhyou-BMI"] = e.target.value; })} /></span>
              <span>血圧：<AppInput size="sm" className={`${inp} w-[6em]`} value={fd.immediates["mokuhyou-BP"]} onChange={e => update(d => { d.immediates["mokuhyou-BP"] = e.target.value; })} /></span>
              <span>HbA1c：<AppInput size="sm" className={`${inp} w-[5em]`} value={fd.immediates["mokuhyou-HbA1c"]} onChange={e => update(d => { d.immediates["mokuhyou-HbA1c"] = e.target.value; })} /></span>
            </div>
            <div className="ml-4 mt-1"><div>【達成目標】</div><AppTextarea size="sm" rows={3} value={fd.immediates["mokuhyou-達成目標"]} onChange={e => update(d => { d.immediates["mokuhyou-達成目標"] = e.target.value; })} /></div>
            <div className="ml-4 mt-1"><div>【行動目標】</div><AppTextarea size="sm" rows={3} value={fd.immediates["mokuhyou-行動目標"]} onChange={e => update(d => { d.immediates["mokuhyou-行動目標"] = e.target.value; })} /></div>
            {fd.mode === "keizoku" && (<div className="ml-4 mt-1"><div>【達成状況】</div><AppTextarea size="sm" rows={3} value={fd.immediates["mokuhyou-目標達成状況"] ?? ""} onChange={e => update(d => { d.immediates["mokuhyou-目標達成状況"] = e.target.value; })} /></div>)}
          </div>
          {/* shokuji */}
          <div className="ml-4">
            <div>【{chk(fd.shokujiCheck, () => update(d => { d.shokujiCheck = !d.shokujiCheck; }))}食事】</div>
            <div className="flex flex-col gap-1 ml-4">
              <div>{chk(fd.shokujiChecks["juuten-食事-摂取量を適正にする-mark"], () => update(d => { d.shokujiChecks["juuten-食事-摂取量を適正にする-mark"] = !d.shokujiChecks["juuten-食事-摂取量を適正にする-mark"]; adaptAllChecks(d); }))} 摂取量を適正にする</div>
              <div>{chk(fd.shokujiChecks["juuten-食事-食塩・調味料を控える-mark"], () => update(d => { d.shokujiChecks["juuten-食事-食塩・調味料を控える-mark"] = !d.shokujiChecks["juuten-食事-食塩・調味料を控える-mark"]; adaptAllChecks(d); }))} 食塩・調味料を控える</div>
              <div>{chk(fd.shokujiChecks["juuten-食事-食物繊維の摂取を増やす-mark"], () => update(d => { d.shokujiChecks["juuten-食事-食物繊維の摂取を増やす-mark"] = !d.shokujiChecks["juuten-食事-食物繊維の摂取を増やす-mark"]; adaptAllChecks(d); }))} 食物繊維の摂取を増やす</div>
              <div>{chk(fd.shokujiChecks["juuten-食事-外食の際の注意事項-mark"], () => update(d => { d.shokujiChecks["juuten-食事-外食の際の注意事項-mark"] = !d.shokujiChecks["juuten-食事-外食の際の注意事項-mark"]; adaptAllChecks(d); }))} 外食の際の注意事項 <AppInput size="sm" className={`${inp} w-[12em]`} value={fd.immediates["juuten-食事-外食の際の注意事項"]} onChange={e => update(d => { d.immediates["juuten-食事-外食の際の注意事項"] = e.target.value; adaptAllChecks(d); })} /></div>
              <div>{chk(fd.shokujiChecks["juuten-食事-油を使った料理の摂取を減らす-mark"], () => update(d => { d.shokujiChecks["juuten-食事-油を使った料理の摂取を減らす-mark"] = !d.shokujiChecks["juuten-食事-油を使った料理の摂取を減らす-mark"]; adaptAllChecks(d); }))} 油を使った料理の摂取を減らす</div>
              <div>{chk(fd.shokujiChecks["juuten-食事-その他-mark"], () => update(d => { d.shokujiChecks["juuten-食事-その他-mark"] = !d.shokujiChecks["juuten-食事-その他-mark"]; adaptAllChecks(d); }))} その他</div>
              <div>{chk(fd.shokujiChecks["juuten-食事-節酒-mark"], () => update(d => { d.shokujiChecks["juuten-食事-節酒-mark"] = !d.shokujiChecks["juuten-食事-節酒-mark"]; adaptAllChecks(d); }))} 節酒 <AppInput size="sm" className={`${inp} w-[10em]`} value={fd.immediates["juuten-食事-節酒"]} onChange={e => update(d => { d.immediates["juuten-食事-節酒"] = e.target.value; adaptAllChecks(d); })} /> を週 <AppInput size="sm" className={`${inp} w-[3em]`} value={fd.immediates["juuten-食事-節酒-回"]} onChange={e => update(d => { d.immediates["juuten-食事-節酒-回"] = e.target.value; adaptAllChecks(d); })} /> 回</div>
              <div>{chk(fd.shokujiChecks["juuten-食事-間食-mark"], () => update(d => { d.shokujiChecks["juuten-食事-間食-mark"] = !d.shokujiChecks["juuten-食事-間食-mark"]; adaptAllChecks(d); }))} 間食 <AppInput size="sm" className={`${inp} w-[10em]`} value={fd.immediates["juuten-食事-間食"]} onChange={e => update(d => { d.immediates["juuten-食事-間食"] = e.target.value; adaptAllChecks(d); })} /> を週 <AppInput size="sm" className={`${inp} w-[3em]`} value={fd.immediates["juuten-食事-間食-回"]} onChange={e => update(d => { d.immediates["juuten-食事-間食-回"] = e.target.value; adaptAllChecks(d); })} /> 回</div>
              <div>{chk(fd.shokujiChecks["juuten-食事-食べ方-mark"], () => update(d => { d.shokujiChecks["juuten-食事-食べ方-mark"] = !d.shokujiChecks["juuten-食事-食べ方-mark"]; adaptAllChecks(d); }))} 食べ方 {chk(fd.shokujiYukkuri, () => update(d => { d.shokujiYukkuri = !d.shokujiYukkuri; adaptAllChecks(d); }))} ゆっくり食べる <AppInput size="sm" className={`${inp} w-[10em]`} value={fd.immediates["juuten-食事-食べ方"]} onChange={e => update(d => { d.immediates["juuten-食事-食べ方"] = e.target.value; adaptAllChecks(d); })} /></div>
              <div>{chk(fd.shokujiChecks["juuten-食事-食事時間-mark"], () => update(d => { d.shokujiChecks["juuten-食事-食事時間-mark"] = !d.shokujiChecks["juuten-食事-食事時間-mark"]; adaptAllChecks(d); }))} 食事時間</div>
            </div>
          </div>
          {/* undou */}
          <div className="ml-4">
            <div>【{chk(fd.undouCheck, () => update(d => { d.undouCheck = !d.undouCheck; }))}運動】</div>
            <div className="flex flex-col gap-1 ml-4">
              <div>{chk(fd.undouChecks["juuten-運動-種類-mark"], () => update(d => { d.undouChecks["juuten-運動-種類-mark"] = !d.undouChecks["juuten-運動-種類-mark"]; adaptAllChecks(d); }))} 運動処方・種類（{chk(fd.undouWalking, () => update(d => { d.undouWalking = !d.undouWalking; adaptAllChecks(d); }))} ウォーキング <AppInput size="sm" className={`${inp} w-[10em]`} value={fd.immediates["juuten-運動-種類"]} onChange={e => update(d => { d.immediates["juuten-運動-種類"] = e.target.value; adaptAllChecks(d); })} />）</div>
              <div style={{ marginLeft: "1.5em" }}>時間 <AppInput size="sm" className={`${inp} w-[8em]`} value={fd.immediates["juuten-運動-時間"]} onChange={e => update(d => { d.immediates["juuten-運動-時間"] = e.target.value; adaptAllChecks(d); })} /></div>
              <div style={{ marginLeft: "1.5em" }}>頻度 {chk(fd.undouEveryDay, () => update(d => { d.undouEveryDay = !d.undouEveryDay; adaptAllChecks(d); }))} ほぼ毎日、週 <AppInput size="sm" className={`${inp} w-[3em]`} value={fd.immediates["juuten-運動-頻度"]} onChange={e => update(d => { d.immediates["juuten-運動-頻度"] = e.target.value; adaptAllChecks(d); })} /> 日</div>
              <div style={{ marginLeft: "1.5em" }}>強度 {chk(fd.undouIntensityBreath, () => update(d => { d.undouIntensityBreath = !d.undouIntensityBreath; adaptAllChecks(d); }))} 息がはずむが会話が可能な強さ or 脈拍 <AppInput size="sm" className={`${inp} w-[3em]`} value={fd.immediates["juuten-運動-強度-脈拍"]} onChange={e => update(d => { d.immediates["juuten-運動-強度-脈拍"] = e.target.value; adaptAllChecks(d); })} /> 拍/分 or <AppInput size="sm" className={`${inp} w-[8em]`} value={fd.immediates["juuten-運動-強度-その他"]} onChange={e => update(d => { d.immediates["juuten-運動-強度-その他"] = e.target.value; adaptAllChecks(d); })} /></div>
              <div>{chk(fd.undouChecks["juuten-運動-活動量-mark"], () => update(d => { d.undouChecks["juuten-運動-活動量-mark"] = !d.undouChecks["juuten-運動-活動量-mark"]; adaptAllChecks(d); }))} 日常生活の活動量増加 <AppInput size="sm" className={`${inp} w-[12em]`} value={fd.immediates["juuten-運動-活動量"]} onChange={e => update(d => { d.immediates["juuten-運動-活動量"] = e.target.value; adaptAllChecks(d); })} /></div>
              <div>{chk(fd.undouChecks["juuten-運動-注意事項-mark"], () => update(d => { d.undouChecks["juuten-運動-注意事項-mark"] = !d.undouChecks["juuten-運動-注意事項-mark"]; adaptAllChecks(d); }))} 運動時の注意事項 <AppInput size="sm" className={`${inp} w-[12em]`} value={fd.immediates["juuten-運動-注意事項"]} onChange={e => update(d => { d.immediates["juuten-運動-注意事項"] = e.target.value; adaptAllChecks(d); })} /></div>
            </div>
          </div>
          {/* tabako */}
          <div className="ml-4">
            <div>【{chk(fd.tabakoCheck, () => update(d => { d.tabakoCheck = !d.tabakoCheck; }))}たばこ】</div>
            <div className="flex flex-col gap-1 ml-4">
              <div>{chk(fd.tabakoChecks["juuten-たばこ-非喫煙者-mark"], () => update(d => { d.tabakoChecks["juuten-たばこ-非喫煙者-mark"] = !d.tabakoChecks["juuten-たばこ-非喫煙者-mark"]; adaptAllChecks(d); }))} 非喫煙者</div>
              <div>{chk(fd.tabakoChecks["juuten-たばこ-禁煙・節煙の有効性-mark"], () => update(d => { d.tabakoChecks["juuten-たばこ-禁煙・節煙の有効性-mark"] = !d.tabakoChecks["juuten-たばこ-禁煙・節煙の有効性-mark"]; adaptAllChecks(d); }))} 禁煙・節煙の有効性</div>
              <div>{chk(fd.tabakoChecks["juuten-たばこ-禁煙の実施補法等-mark"], () => update(d => { d.tabakoChecks["juuten-たばこ-禁煙の実施補法等-mark"] = !d.tabakoChecks["juuten-たばこ-禁煙の実施補法等-mark"]; adaptAllChecks(d); }))} 禁煙の実施補法等</div>
            </div>
          </div>
          {/* sonota */}
          <div className="ml-4">
            <div>【{chk(fd.sonotaCheck, () => update(d => { d.sonotaCheck = !d.sonotaCheck; }))}その他】</div>
            <div className="flex flex-wrap gap-3 ml-4">
              <span>{chk(fd.sonotaChecks["juuten-その他-仕事-mark"], () => update(d => { d.sonotaChecks["juuten-その他-仕事-mark"] = !d.sonotaChecks["juuten-その他-仕事-mark"]; adaptAllChecks(d); }))} 仕事</span>
              <span>{chk(fd.sonotaChecks["juuten-その他-余暇-mark"], () => update(d => { d.sonotaChecks["juuten-その他-余暇-mark"] = !d.sonotaChecks["juuten-その他-余暇-mark"]; adaptAllChecks(d); }))} 余暇</span>
              <span>{chk(fd.sonotaChecks["juuten-その他-睡眠の確保-mark"], () => update(d => { d.sonotaChecks["juuten-その他-睡眠の確保-mark"] = !d.sonotaChecks["juuten-その他-睡眠の確保-mark"]; adaptAllChecks(d); }))} 睡眠の確保</span>
              <span>{chk(fd.sonotaChecks["juuten-その他-減量-mark"], () => update(d => { d.sonotaChecks["juuten-その他-減量-mark"] = !d.sonotaChecks["juuten-その他-減量-mark"]; adaptAllChecks(d); }))} 減量</span>
              <span>{chk(fd.sonotaChecks["juuten-その他-家庭での計測-mark"], () => update(d => { d.sonotaChecks["juuten-その他-家庭での計測-mark"] = !d.sonotaChecks["juuten-その他-家庭での計測-mark"]; adaptAllChecks(d); }))} 家庭での計測</span>
            </div>
            <div className="ml-4">{chk(fd.sonotaChecks["juuten-その他-その他-mark"], () => update(d => { d.sonotaChecks["juuten-その他-その他-mark"] = !d.sonotaChecks["juuten-その他-その他-mark"]; adaptAllChecks(d); }))} その他 <AppInput size="sm" className={`${inp} w-[14em]`} value={fd.immediates["juuten-その他-その他"]} onChange={e => update(d => { d.immediates["juuten-その他-その他"] = e.target.value; adaptAllChecks(d); })} /></div>
          </div>
          {/* kensa */}
          <div>
            <div className="font-bold">【検査】</div>
            <div className="ml-4">
              <div>【血液検査項目】採血日 <AppInput size="sm" className={`${inp} w-[8em]`} value={fd.kensaDate} onChange={e => update(d => { d.kensaDate = e.target.value; })} /></div>
              <div className="flex gap-4 mt-1">
                <div className="flex flex-col gap-1">
                  <div>{chk(fd.kensaChecks["kensa-血糖-mark"], () => update(d => { d.kensaChecks["kensa-血糖-mark"] = !d.kensaChecks["kensa-血糖-mark"]; }))} 血糖（{chk(fd.kensaChecks["kensa-血糖-空腹時-mark"], () => update(d => { d.kensaChecks["kensa-血糖-空腹時-mark"] = !d.kensaChecks["kensa-血糖-空腹時-mark"]; adaptAllChecks(d); }))} 空腹時 {chk(fd.kensaChecks["kensa-血糖-随時-mark"], () => update(d => { d.kensaChecks["kensa-血糖-随時-mark"] = !d.kensaChecks["kensa-血糖-随時-mark"]; adaptAllChecks(d); }))} 随時 {chk(fd.kensaChecks["kensa-血糖-食後-mark"], () => update(d => { d.kensaChecks["kensa-血糖-食後-mark"] = !d.kensaChecks["kensa-血糖-食後-mark"]; adaptAllChecks(d); }))} 食後 <AppInput size="sm" className={`${inp} w-[2em]`} value={fd.immediates["kensa-血糖-食後"]} onChange={e => update(d => { d.immediates["kensa-血糖-食後"] = e.target.value; adaptAllChecks(d); })} /> 時間）（<AppInput size="sm" className={`${inp} w-[4em]`} value={fd.immediates["kensa-血糖-値"]} onChange={e => update(d => { d.immediates["kensa-血糖-値"] = e.target.value; adaptAllChecks(d); })} /> mg/dl）</div>
                  <div>{chk(fd.kensaChecks["kensa-HbA1c-mark"], () => update(d => { d.kensaChecks["kensa-HbA1c-mark"] = !d.kensaChecks["kensa-HbA1c-mark"]; }))} HbA1c <AppInput size="sm" className={`${inp} w-[4em]`} value={fd.immediates["kensa-HbA1c"]} onChange={e => update(d => { d.immediates["kensa-HbA1c"] = e.target.value; adaptAllChecks(d); })} /> %</div>
                </div>
                <div className="flex flex-col gap-1">
                  <div>{chk(fd.kensaChecks["kensa-総コレステロール-mark"], () => update(d => { d.kensaChecks["kensa-総コレステロール-mark"] = !d.kensaChecks["kensa-総コレステロール-mark"]; }))} 総コレステロール <AppInput size="sm" className={`${inp} w-[4em]`} value={fd.immediates["kensa-総コレステロール"]} onChange={e => update(d => { d.immediates["kensa-総コレステロール"] = e.target.value; adaptAllChecks(d); })} /> mg/dl</div>
                  <div>{chk(fd.kensaChecks["kensa-中性脂肪-mark"], () => update(d => { d.kensaChecks["kensa-中性脂肪-mark"] = !d.kensaChecks["kensa-中性脂肪-mark"]; }))} 中性脂肪 <AppInput size="sm" className={`${inp} w-[4em]`} value={fd.immediates["kensa-中性脂肪"]} onChange={e => update(d => { d.immediates["kensa-中性脂肪"] = e.target.value; adaptAllChecks(d); })} /> mg/dl</div>
                  <div>{chk(fd.kensaChecks["kensa-ＨＤＬコレステロール-mark"], () => update(d => { d.kensaChecks["kensa-ＨＤＬコレステロール-mark"] = !d.kensaChecks["kensa-ＨＤＬコレステロール-mark"]; }))} HDLコレステロール <AppInput size="sm" className={`${inp} w-[4em]`} value={fd.immediates["kensa-ＨＤＬコレステロール"]} onChange={e => update(d => { d.immediates["kensa-ＨＤＬコレステロール"] = e.target.value; adaptAllChecks(d); })} /> mg/dl</div>
                  <div>{chk(fd.kensaChecks["kensa-ＬＤＬコレステロール-mark"], () => update(d => { d.kensaChecks["kensa-ＬＤＬコレステロール-mark"] = !d.kensaChecks["kensa-ＬＤＬコレステロール-mark"]; }))} LDLコレステロール <AppInput size="sm" className={`${inp} w-[4em]`} value={fd.immediates["kensa-ＬＤＬコレステロール"]} onChange={e => update(d => { d.immediates["kensa-ＬＤＬコレステロール"] = e.target.value; adaptAllChecks(d); })} /> mg/dl</div>
                  <div>{chk(fd.kensaChecks["kensa-血液検査項目-その他-mark"], () => update(d => { d.kensaChecks["kensa-血液検査項目-その他-mark"] = !d.kensaChecks["kensa-血液検査項目-その他-mark"]; }))} その他 <AppInput size="sm" className={`${inp} w-[12em]`} value={fd.immediates["kensa-血液検査項目-その他"]} onChange={e => update(d => { d.immediates["kensa-血液検査項目-その他"] = e.target.value; adaptAllChecks(d); })} /></div>
                </div>
              </div>
              <div className="mt-1">
                <div>【その他】</div>
                <div>{chk(fd.kensaChecks["kensa-栄養状態-mark"], () => update(d => { d.kensaChecks["kensa-栄養状態-mark"] = !d.kensaChecks["kensa-栄養状態-mark"]; }))} 栄養状態（{chk(fd.kensaChecks["kensa-栄養状態-低栄養状態の恐れ"], () => update(d => { d.kensaChecks["kensa-栄養状態-低栄養状態の恐れ"] = !d.kensaChecks["kensa-栄養状態-低栄養状態の恐れ"]; adaptAllChecks(d); }))} 低栄養状態の恐れ {chk(fd.kensaChecks["kensa-栄養状態-良好"], () => update(d => { d.kensaChecks["kensa-栄養状態-良好"] = !d.kensaChecks["kensa-栄養状態-良好"]; adaptAllChecks(d); }))} 良好 {chk(fd.kensaChecks["kensa-栄養状態-肥満"], () => update(d => { d.kensaChecks["kensa-栄養状態-肥満"] = !d.kensaChecks["kensa-栄養状態-肥満"]; adaptAllChecks(d); }))} 肥満）</div>
                <div>{chk(fd.kensaChecks["kensa-その他-その他-mark"], () => update(d => { d.kensaChecks["kensa-その他-その他-mark"] = !d.kensaChecks["kensa-その他-その他-mark"]; }))} その他 <AppInput size="sm" className={`${inp} w-[14em]`} value={fd.immediates["kensa-その他-その他"]} onChange={e => update(d => { d.immediates["kensa-その他-その他"] = e.target.value; adaptAllChecks(d); })} /></div>
              </div>
            </div>
          </div>
        </div>
      </div>

      <DrawerDialog
        isOpen={printState !== null}
        ops={printState?.ops}
        width={210}
        height={297}
        scale={2}
        kind="ryouyou"
        title="療養計画書"
        onClose={() => setPrintState(null)}
      />
    </div>
  );
}
