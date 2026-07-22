"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { getClinicInfo, listVisitByPatientReverse } from "@/lib/api";
import type { ClinicInfo } from "@/lib/models/clinic-info";
import type { Patient } from "@/lib/models/patient";
import type { Op } from "@/lib/drawer/compiler/op";
import {
  drawRyouyouhiDouisho,
  mkRyouyouhiDouishoDrawerData,
  type HouseVisit,
  type RyouyouhiDouishoDrawerData,
  type SymptomContracture,
  type SymptomWeakness,
  type Treatment,
} from "@/lib/drawer/forms/ryouyouhi-douisho/ryouyouhi-douisho-drawer";
import DrawerDialog from "@/lib/drawer/DrawerDialog";
import { DateWrapper } from "@/lib/date-wrapper";
import SelectPatientBySearchDialog from "@/components/practice/exam/SelectPatientBySearchDialog";
import AppButton from "@/components/ui-app/AppButton";
import AppInput from "@/components/ui-app/AppInput";
import AppCheckbox from "@/components/ui-app/AppCheckbox";

const contentMark = "[[[療養費同意書]]]";

interface RyouyouhiDouishoProps {
  isVisible: boolean;
}

export default function RyouyouhiDouisho({ isVisible }: RyouyouhiDouishoProps) {
  const [data, setData] = useState<RyouyouhiDouishoDrawerData>(() =>
    mkRyouyouhiDouishoDrawerData()
  );
  const [printOps, setPrintOps] = useState<Op[] | null>(null);
  const [showPatientSearch, setShowPatientSearch] = useState(false);
  const clinicInfoRef = useRef<ClinicInfo | null>(null);

  const update = useCallback(
    <K extends keyof RyouyouhiDouishoDrawerData>(
      key: K,
      value: RyouyouhiDouishoDrawerData[K]
    ) => {
      setData((prev) => ({ ...prev, [key]: value }));
    },
    []
  );

  useEffect(() => {
    const today = DateWrapper.fromDate(new Date());
    const todayStr = today.format1();
    getClinicInfo().then((info) => {
      clinicInfoRef.current = info;
      setData((prev) => ({
        ...prev,
        "condition-name": "筋麻痺、筋委縮、関節拘縮",
        "consent-type": "初回の同意",
        "clinic-name": info.name,
        "clinic-address": info.address,
        "doctor-name": info.doctorName,
        "issue-date": todayStr,
        "examination-date": todayStr,
      }));
    });
  }, []);

  async function handleSelectPatient(patient: Patient) {
    const bd = DateWrapper.from(new Date(patient.birthday));
    const birthStr = `${bd.getGengou()}${bd.getNen()}年${bd.getMonth()}月${bd.getDay()}日`;
    const updates: Partial<RyouyouhiDouishoDrawerData> = {
      "patient-name": `${patient.lastName}${patient.firstName}`,
      "patient-address": patient.address || "",
      "birth-date": birthStr,
    };
    try {
      const visits = await listVisitByPatientReverse(patient.patientId, 0, 1);
      if (visits.length > 0) {
        const lastVisitDate = DateWrapper.from(new Date(visits[0].visitedAt));
        updates["examination-date"] = lastVisitDate.format1();
      }
    } catch {
      // keep default examination-date
    }
    setData((prev) => ({ ...prev, ...updates }));
    setShowPatientSearch(false);
  }

  function doReset() {
    const d = mkRyouyouhiDouishoDrawerData();
    const today = DateWrapper.fromDate(new Date()).format1();
    d["condition-name"] = "筋麻痺、筋委縮、関節拘縮";
    d["issue-date"] = today;
    d["examination-date"] = today;
    if (clinicInfoRef.current) {
      d["clinic-name"] = clinicInfoRef.current.name;
      d["clinic-address"] = clinicInfoRef.current.address;
      d["doctor-name"] = clinicInfoRef.current.doctorName;
    }
    setData(d);
  }

  function doPrint() {
    const ops = drawRyouyouhiDouisho(data);
    setPrintOps(ops);
  }

  async function doCopyToClipboard() {
    const json = JSON.stringify(data);
    const content = `療養費同意書作成\n\n${contentMark}\n${json}`;
    await navigator.clipboard.writeText(content);
    alert("内容をクリップボードにコピーしました。");
  }

  async function doPasteFromClipboard() {
    const content = await navigator.clipboard.readText();
    const i = content.indexOf(contentMark);
    if (i >= 0) {
      const json = content.substring(i + contentMark.length);
      setData(JSON.parse(json));
      alert("クリップボードの内容を貼付けました。");
    }
  }

  function updateWeakness(key: keyof SymptomWeakness, checked: boolean) {
    setData((prev) => ({
      ...prev,
      "symptom-weakness": { ...prev["symptom-weakness"], [key]: checked },
    }));
  }

  function updateContracture(
    key: keyof Omit<SymptomContracture, "その他">,
    checked: boolean
  ) {
    setData((prev) => ({
      ...prev,
      "symptom-contracture": {
        ...prev["symptom-contracture"],
        [key]: checked,
      },
    }));
  }

  function updateTreatment(key: keyof Treatment, checked: boolean) {
    setData((prev) => ({
      ...prev,
      treatment: { ...prev.treatment, [key]: checked },
    }));
  }

  function updateHouseVisit(updates: Partial<HouseVisit>) {
    setData((prev) => ({
      ...prev,
      "house-visit": { ...prev["house-visit"], ...updates },
    }));
  }

  if (!isVisible) return null;

  const weaknessKeys: (keyof SymptomWeakness)[] = [
    "躯幹", "右上肢", "左上肢", "右下肢", "左下肢",
  ];
  const contractureRight: (keyof Omit<SymptomContracture, "その他">)[] = [
    "右肩", "右肘", "右手首", "右股関節", "右膝", "右足首",
  ];
  const contractureLeft: (keyof Omit<SymptomContracture, "その他">)[] = [
    "左肩", "左肘", "左手首", "左股関節", "左膝", "左足首",
  ];
  const massageKeys: (keyof Treatment)[] = [
    "マッサージ-躯幹", "マッサージ-右上肢", "マッサージ-左上肢",
    "マッサージ-右下肢", "マッサージ-左下肢",
  ];
  const henkeiKeys: (keyof Treatment)[] = [
    "変形徒手矯正術-右上肢", "変形徒手矯正術-左上肢",
    "変形徒手矯正術-右下肢", "変形徒手矯正術-左下肢",
  ];

  return (
    <div>
      <div className="flex items-center gap-2 mb-3">
        <AppButton size="sm" onClick={() => setShowPatientSearch(true)}>患者選択</AppButton>
        <AppButton size="sm" onClick={doPrint}>印刷</AppButton>
        <AppButton size="sm" variant="outline" onClick={doReset}>リセット</AppButton>
        <AppButton size="sm" variant="outline" onClick={() => void doCopyToClipboard()}>
          クリップボードにコピー
        </AppButton>
        <AppButton size="sm" variant="outline" onClick={() => void doPasteFromClipboard()}>
          クリップボードを貼付け
        </AppButton>
      </div>

      <div className="flex flex-col gap-3 max-w-[600px]">
        <Field label="住所" value={data["patient-address"]} onChange={(v) => update("patient-address", v)} />
        <Field label="氏名" value={data["patient-name"]} onChange={(v) => update("patient-name", v)} />
        <Field label="生年月日" value={data["birth-date"]} onChange={(v) => update("birth-date", v)} />
        <Field label="傷病名" value={data["condition-name"]} onChange={(v) => update("condition-name", v)} />
        <Field label="発病年月日" value={data["onset-date"]} onChange={(v) => update("onset-date", v)} />

        <div>
          <div className="font-bold mb-1">同意区分</div>
          <div className="flex items-center gap-4">
            <label>
              <input type="radio" name="consent-type" checked={data["consent-type"] === "初回の同意"} onChange={() => update("consent-type", "初回の同意")} />{" "}
              初回の同意
            </label>
            <label>
              <input type="radio" name="consent-type" checked={data["consent-type"] === "再同意"} onChange={() => update("consent-type", "再同意")} />{" "}
              再同意
            </label>
          </div>
        </div>

        <div>
          <div className="font-bold mb-1">症状（筋麻痺・筋委縮）</div>
          <div className="flex flex-wrap gap-3">
            {weaknessKeys.map((key) => (
              <AppCheckbox
                key={key}
                checked={data["symptom-weakness"][key] ?? false}
                onCheckedChange={({ checked }) => updateWeakness(key, !!checked)}
              >
                {key}
              </AppCheckbox>
            ))}
          </div>
        </div>

        <div>
          <div className="font-bold mb-1">症状（関節拘縮）</div>
          <div className="text-sm mb-1">右側</div>
          <div className="flex flex-wrap gap-3 mb-2">
            {contractureRight.map((key) => (
              <AppCheckbox
                key={key}
                checked={data["symptom-contracture"][key] ?? false}
                onCheckedChange={({ checked }) => updateContracture(key, !!checked)}
              >
                {key}
              </AppCheckbox>
            ))}
          </div>
          <div className="text-sm mb-1">左側</div>
          <div className="flex flex-wrap gap-3 mb-2">
            {contractureLeft.map((key) => (
              <AppCheckbox
                key={key}
                checked={data["symptom-contracture"][key] ?? false}
                onCheckedChange={({ checked }) => updateContracture(key, !!checked)}
              >
                {key}
              </AppCheckbox>
            ))}
          </div>
          <div className="flex items-center gap-2">
            <div className="text-sm">その他：</div>
            <AppInput
              size="sm"
              className="w-[20em]"
              value={data["symptom-contracture"]["その他"] ?? ""}
              onChange={(e) =>
                setData((prev) => ({
                  ...prev,
                  "symptom-contracture": {
                    ...prev["symptom-contracture"],
                    "その他": e.target.value,
                  },
                }))
              }
            />
          </div>
        </div>

        <div>
          <div className="font-bold mb-1">施術の種類・施術部位</div>
          <div className="border border-gray-200 rounded-md p-2 mb-2">
            <div className="text-sm font-semibold mb-1">マッサージ</div>
            <div className="flex flex-wrap gap-3">
              {massageKeys.map((key) => (
                <AppCheckbox
                  key={key}
                  checked={data.treatment[key] ?? false}
                  onCheckedChange={({ checked }) => updateTreatment(key, !!checked)}
                >
                  {key.replace("マッサージ-", "")}
                </AppCheckbox>
              ))}
            </div>
          </div>
          <div className="border border-gray-200 rounded-md p-2">
            <div className="text-sm font-semibold mb-1">変形徒手矯正術</div>
            <div className="flex flex-wrap gap-3">
              {henkeiKeys.map((key) => (
                <AppCheckbox
                  key={key}
                  checked={data.treatment[key] ?? false}
                  onCheckedChange={({ checked }) => updateTreatment(key, !!checked)}
                >
                  {key.replace("変形徒手矯正術-", "")}
                </AppCheckbox>
              ))}
            </div>
          </div>
        </div>

        <Field label="症状（その他）" value={data["symptom-sonota"]} onChange={(v) => update("symptom-sonota", v)} />

        <div>
          <div className="font-bold mb-1">往療</div>
          <div className="border border-gray-200 rounded-md p-2">
            <div className="flex items-center gap-4 mb-2">
              <label>
                <input type="radio" name="house-visit-required" checked={data["house-visit"].required} onChange={() => updateHouseVisit({ required: true })} />{" "}
                １．必要とする
              </label>
              <label>
                <input type="radio" name="house-visit-required" checked={!data["house-visit"].required} onChange={() => updateHouseVisit({ required: false })} />{" "}
                ２．必要としない
              </label>
            </div>
            <div className="flex items-center gap-2 mb-2">
              <div className="text-sm">介護保険の要介護度：</div>
              <AppInput
                size="sm"
                className="w-[10em]"
                value={data["house-visit"].kaigodo ?? ""}
                onChange={(e) => updateHouseVisit({ kaigodo: e.target.value })}
              />
            </div>
            {data["house-visit"].required && (
              <div>
                <div className="text-sm mb-1">往療を必要とする理由</div>
                <div className="flex flex-col gap-1">
                  <label>
                    <input type="radio" name="house-visit-reason" checked={data["house-visit"].reason === 1} onChange={() => updateHouseVisit({ reason: 1 })} />{" "}
                    １．独歩による公共交通機関を使っての外出が困難
                  </label>
                  <label>
                    <input type="radio" name="house-visit-reason" checked={data["house-visit"].reason === 2} onChange={() => updateHouseVisit({ reason: 2 })} />{" "}
                    ２．認知症や視覚、内部、精神障害などにより単独での外出が困難
                  </label>
                  <label>
                    <input type="radio" name="house-visit-reason" checked={data["house-visit"].reason === 3} onChange={() => updateHouseVisit({ reason: 3 })} />{" "}
                    ３．その他
                  </label>
                </div>
                {data["house-visit"].reason === 3 && (
                  <AppInput
                    size="sm"
                    className="mt-1 ml-6 w-[30em]"
                    placeholder="その他の理由を入力してください"
                    value={data["house-visit"].reasonString ?? ""}
                    onChange={(e) => updateHouseVisit({ reasonString: e.target.value })}
                  />
                )}
              </div>
            )}
          </div>
        </div>

        <Field label="注意事項等" value={data.notice} onChange={(v) => update("notice", v)} />
        <Field label="診察日" value={data["examination-date"]} onChange={(v) => update("examination-date", v)} />
        <Field label="発行日" value={data["issue-date"]} onChange={(v) => update("issue-date", v)} />
        <Field label="保険医療機関名" value={data["clinic-name"]} onChange={(v) => update("clinic-name", v)} />
        <Field label="所在地" value={data["clinic-address"]} onChange={(v) => update("clinic-address", v)} />
        <Field label="保険医氏名" value={data["doctor-name"]} onChange={(v) => update("doctor-name", v)} />
      </div>

      {showPatientSearch && (
        <SelectPatientBySearchDialog
          isOpen={true}
          onClose={() => setShowPatientSearch(false)}
          onSelect={(p) => void handleSelectPatient(p)}
        />
      )}

      {printOps && (
        <DrawerDialog
          isOpen={true}
          ops={printOps}
          width={210}
          height={297}
          scale={2}
          kind="ryouyouhi"
          title="療養費同意書"
          onClose={() => setPrintOps(null)}
        />
      )}
    </div>
  );
}

function Field({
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
      <div className="font-bold whitespace-nowrap min-w-[8em]">{label}</div>
      <AppInput size="sm" value={value} onChange={(e) => onChange(e.target.value)} />
    </div>
  );
}
