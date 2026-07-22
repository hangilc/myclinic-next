"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { getClinicInfo, getPatient } from "@/lib/api";
import type { ClinicInfo } from "@/lib/models/clinic-info";
import type { Patient } from "@/lib/models/patient";
import type { Op } from "@/lib/drawer/compiler/op";
import { drawHoumonKango } from "@/lib/drawer/forms/houmon-kango/houmon-kango-drawer";
import DrawerDialog from "@/lib/drawer/DrawerDialog";
import { DateWrapper } from "@/lib/date-wrapper";
import { GengouList } from "@/lib/wareki";
import { type DataInterface, mkDataMap } from "./data-form";
import { parseDataSource } from "./houmon-kango-helper";
import SelectPatientBySearchDialog from "@/components/practice/exam/SelectPatientBySearchDialog";
import EditableDate from "@/components/EditableDate";
import AppButton from "@/components/ui-app/AppButton";
import AppInput from "@/components/ui-app/AppInput";
import AppLink from "@/components/ui-app/AppLink";
import AppTextarea from "@/components/ui-app/AppTextarea";

type DataMapKeys = keyof DataInterface;

const gengouNames: string[] = GengouList.map((g) => g.name);
const dataMarker = "[[[訪問看護]]]";

const titleChoices = [
  { title: "介護予防訪問看護・訪問看護指示書", subtitle: "訪問看護指示期間" },
  { title: "訪問リハビリテーション診療情報提供書", subtitle: "指示期間" },
];

interface HoumonKangoProps {
  isVisible: boolean;
}

export default function HoumonKango({ isVisible }: HoumonKangoProps) {
  const [patient, setPatient] = useState<Patient | null>(null);
  const [startDate, setStartDate] = useState<string>("");
  const [uptoDate, setUptoDate] = useState<string>("");
  const [issueDate, setIssueDate] = useState<string>(
    DateWrapper.fromDate(new Date()).asSqlDate()
  );
  const [dataMap, setDataMap] = useState<DataInterface>(() => {
    const m = mkDataMap();
    m["タイトル"] = "介護予防訪問看護・訪問看護指示書";
    m["サブタイトル"] = "訪問看護指示期間";
    return m;
  });
  const [showInputs, setShowInputs] = useState(false);
  const [showTitleChoices, setShowTitleChoices] = useState(false);
  const [dataSource, setDataSource] = useState("");
  const [dataSourceErrors, setDataSourceErrors] = useState<string[]>([]);
  const [printOps, setPrintOps] = useState<Op[] | null>(null);
  const [showPatientSearch, setShowPatientSearch] = useState(false);
  const clinicInfoRef = useRef<ClinicInfo | null>(null);

  const updateField = useCallback((key: DataMapKeys, value: string) => {
    setDataMap((prev) => ({ ...prev, [key]: value }));
  }, []);

  const updateFields = useCallback((updates: Partial<DataInterface>) => {
    setDataMap((prev) => ({ ...prev, ...updates }));
  }, []);

  useEffect(() => {
    getClinicInfo().then((info) => {
      clinicInfoRef.current = info;
      updateFields({
        "医療機関名": info.name,
        "医療機関（住所）": `${info.postalCode} ${info.address}`,
        "医療機関（電話）": info.tel,
        "医療機関（ＦＡＸ）": info.fax,
        "医師氏名": info.doctorName,
      });
    });
  }, [updateFields]);

  useEffect(() => {
    if (issueDate) {
      const k = DateWrapper.fromSqlDate(issueDate);
      updateFields({
        "発行日（元号）": k.getGengou(),
        "発行日（年）": k.getNen().toString(),
        "発行日（月）": k.getMonth().toString(),
        "発行日（日）": k.getDay().toString(),
      });
      if (patient) {
        const age = DateWrapper.from(new Date(patient.birthday)).getAgeAt(
          new Date(issueDate)
        );
        updateField("年齢", age.toString());
      }
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [issueDate]);

  function applyPatient(p: Patient) {
    setPatient(p);
    const k = DateWrapper.from(new Date(p.birthday));
    const clearGengou: Partial<DataInterface> = {};
    for (const g of gengouNames) {
      const key = `生年月日（元号：${g}）` as DataMapKeys;
      clearGengou[key] = "";
    }
    const gKey = `生年月日（元号：${k.getGengou()}）` as DataMapKeys;
    const age = k.getAgeAt(issueDate ? new Date(issueDate) : new Date());
    updateFields({
      ...clearGengou,
      "患者氏名": `${p.lastName}${p.firstName}`,
      "患者住所": p.address,
      [gKey]: "1",
      "生年月日（年）": k.getNen().toString(),
      "生年月日（月）": k.getMonth().toString(),
      "生年月日（日）": k.getDay().toString(),
      "年齢": age.toString(),
    });
  }

  function doClearPatient() {
    setPatient(null);
    setStartDate("");
    setUptoDate("");
    setIssueDate(DateWrapper.fromDate(new Date()).asSqlDate());
    setDataSource("");
    const m = mkDataMap();
    m["タイトル"] = "介護予防訪問看護・訪問看護指示書";
    m["サブタイトル"] = "訪問看護指示期間";
    setDataMap(m);
    if (clinicInfoRef.current) {
      const info = clinicInfoRef.current;
      updateFields({
        "医療機関名": info.name,
        "医療機関（住所）": `${info.postalCode} ${info.address}`,
        "医療機関（電話）": info.tel,
        "医療機関（ＦＡＸ）": info.fax,
        "医師氏名": info.doctorName,
      });
    }
  }

  function applyStartDate(sd: string, currentUptoDate?: string) {
    setStartDate(sd);
    const effectiveUptoDate = currentUptoDate !== undefined ? currentUptoDate : uptoDate;
    if (sd) {
      const d = new Date(sd);
      const k = DateWrapper.from(d);
      updateFields({
        "訪問看護指示期間開始（元号）": k.getGengou(),
        "訪問看護指示期間開始（年）": k.getNen().toString(),
        "訪問看護指示期間開始（月）": k.getMonth().toString(),
        "訪問看護指示期間開始（日）": k.getDay().toString(),
      });
      if (!effectiveUptoDate) {
        let ud: DateWrapper;
        if (d.getDate() === 1) {
          ud = DateWrapper.from(d).incMonth(2).getLastDayOfSameMonth();
        } else {
          ud = DateWrapper.from(d).incMonth(3).incDay(-1);
        }
        const udStr = ud.asSqlDate();
        setUptoDate(udStr);
        updateFields({
          "訪問看護指示期間期限（元号）": ud.getGengou(),
          "訪問看護指示期間期限（年）": ud.getNen().toString(),
          "訪問看護指示期間期限（月）": ud.getMonth().toString(),
          "訪問看護指示期間期限（日）": ud.getDay().toString(),
        });
      }
    } else {
      updateFields({
        "訪問看護指示期間開始（元号）": "",
        "訪問看護指示期間開始（年）": "",
        "訪問看護指示期間開始（月）": "",
        "訪問看護指示期間開始（日）": "",
      });
    }
  }

  function applyUptoDate(ud: string) {
    setUptoDate(ud);
    if (ud) {
      const k = DateWrapper.fromSqlDate(ud);
      updateFields({
        "訪問看護指示期間期限（元号）": k.getGengou(),
        "訪問看護指示期間期限（年）": k.getNen().toString(),
        "訪問看護指示期間期限（月）": k.getMonth().toString(),
        "訪問看護指示期間期限（日）": k.getDay().toString(),
      });
    } else {
      updateFields({
        "訪問看護指示期間期限（元号）": "",
        "訪問看護指示期間期限（年）": "",
        "訪問看護指示期間期限（月）": "",
        "訪問看護指示期間期限（日）": "",
      });
    }
  }

  function doCreate() {
    const ops = drawHoumonKango(dataMap);
    setPrintOps(ops);
  }

  function capture(): { data: string; map: Record<string, string> } {
    const cap: Record<string, string> = {};
    const excludes: string[] = [
      "患者氏名",
      ...gengouNames.map((g) => `生年月日（元号：${g}）`),
      "生年月日（年）", "生年月日（月）", "生年月日（日）", "年齢",
      "訪問看護指示期間開始（元号）", "訪問看護指示期間開始（年）",
      "訪問看護指示期間開始（月）", "訪問看護指示期間開始（日）",
      "訪問看護指示期間期限（元号）", "訪問看護指示期間期限（年）",
      "訪問看護指示期間期限（月）", "訪問看護指示期間期限（日）",
      "患者住所",
      "発行日（元号）", "発行日（年）", "発行日（月）", "発行日（日）",
      "医療機関（住所）", "医療機関（電話）", "医療機関（ＦＡＸ）",
      "医師氏名", "医療機関名",
    ];
    if (patient) {
      cap["patient-id"] = patient.patientId.toString();
    }
    if (startDate) cap["start-date"] = startDate;
    if (uptoDate) cap["upto-date"] = uptoDate;
    if (issueDate) cap["issue-date"] = issueDate;
    for (const key in dataMap) {
      if (!excludes.includes(key)) {
        const value = dataMap[key as DataMapKeys];
        if (value) cap[key] = value;
      }
    }
    const data = Object.entries(cap)
      .map(([k, v]) => `${k}:::${v}`)
      .join("\n");
    return { data, map: cap };
  }

  function doCapture() {
    const { data } = capture();
    setDataSource(data);
  }

  async function doRestore() {
    let src = dataSource;
    const markerIdx = src.indexOf(dataMarker);
    if (markerIdx >= 0) {
      src = src.substring(markerIdx + dataMarker.length);
    }
    const parsed = parseDataSource(src);
    const keys = Object.keys(dataMap);
    const errors = [...parsed.errors];
    const updates: Partial<DataInterface> = {};

    for (const key in parsed.data) {
      const value = parsed.data[key];
      if (key === "patient-id") {
        const p = await getPatient(parseInt(value));
        applyPatient(p);
      } else if (key === "start-date") {
        applyStartDate(value);
      } else if (key === "upto-date") {
        applyUptoDate(value);
      } else if (key === "issue-date") {
        setIssueDate(value);
      } else if (keys.includes(key)) {
        updates[key as DataMapKeys] = value;
      } else {
        errors.push(`Invalid key: ${key}`);
      }
    }
    updateFields(updates);
    setDataSourceErrors(errors);
  }

  function doUpdateDates() {
    const newIssue = DateWrapper.fromDate(new Date()).asSqlDate();
    setIssueDate(newIssue);
    if (uptoDate) {
      const newStart = DateWrapper.fromSqlDate(uptoDate).incDay(1).asSqlDate();
      setUptoDate("");
      applyStartDate(newStart, "");
    }
  }

  function doShinryouroku() {
    const { data, map } = capture();
    let shijisho = map["タイトル"] ?? "";
    if (shijisho.includes("訪問看護指示書")) {
      shijisho = "訪問看護指示書";
    }
    const startPart = startDate
      ? `${DateWrapper.fromSqlDate(startDate).format1()}から`
      : "";
    const uptoPart = uptoDate
      ? `${DateWrapper.fromSqlDate(uptoDate).format1()}まで`
      : "";
    const lines: string[] = [];
    lines.push(`${shijisho}作成。`, "\n");
    if (map["提出先"]) lines.push(`${map["提出先"]}。`);
    if (startPart && uptoPart) lines.push(`${startPart}、${uptoPart}。`);
    lines.push("\n\n[[[訪問看護]]]\n");
    lines.push(data);
    lines.push("\n");
    navigator.clipboard.writeText(lines.join(""));
    alert("クリップボードに診療録用文をコピーしました。");
  }

  if (!isVisible) return null;

  const inputFields: DataMapKeys[] = Object.keys(mkDataMap()) as DataMapKeys[];

  return (
    <div>
      <div className="flex flex-col gap-2">
        <div>
          {patient == null ? (
            <AppButton size="sm" onClick={() => setShowPatientSearch(true)}>
              患者選択
            </AppButton>
          ) : (
            <AppButton size="sm" onClick={doClearPatient}>
              患者終了
            </AppButton>
          )}
          {patient && (
            <span className="ml-2">患者：{patient.lastName} {patient.firstName}</span>
          )}
        </div>

        <div className="flex items-center gap-2">
          <span className="whitespace-nowrap">タイトル：</span>
          <AppInput
            size="sm"
            className="w-[22em]"
            value={dataMap["タイトル"] ?? ""}
            onChange={(e) => updateField("タイトル", e.target.value)}
          />
          <AppLink className="text-sm" onClick={() => setShowTitleChoices(!showTitleChoices)}>
            {showTitleChoices ? "▲" : "▼"}
          </AppLink>
        </div>
        {showTitleChoices && (
          <div className="ml-4">
            {titleChoices.map((c, i) => (
              <div
                key={i}
                className="cursor-pointer hover:bg-gray-100 px-1"
                onClick={() => {
                  updateFields({ "タイトル": c.title, "サブタイトル": c.subtitle });
                  setShowTitleChoices(false);
                }}
              >
                {c.title}
              </div>
            ))}
          </div>
        )}

        <div className="flex flex-wrap gap-4">
          <div className="flex items-center gap-1">
            <span className="whitespace-nowrap">開始日：</span>
            {startDate ? (
              <>
                <EditableDate
                  date={DateWrapper.fromSqlDate(startDate)}
                  onChange={(dw) => applyStartDate(dw.asSqlDate())}
                />
                <AppLink className="text-xs" onClick={() => { setStartDate(""); applyStartDate(""); }}>クリア</AppLink>
              </>
            ) : (
              <AppLink className="text-sm" onClick={() => applyStartDate(DateWrapper.fromDate(new Date()).asSqlDate())}>設定</AppLink>
            )}
          </div>
          <div className="flex items-center gap-1">
            <span className="whitespace-nowrap">終了日：</span>
            {uptoDate ? (
              <>
                <EditableDate
                  date={DateWrapper.fromSqlDate(uptoDate)}
                  onChange={(dw) => applyUptoDate(dw.asSqlDate())}
                />
                <AppLink className="text-xs" onClick={() => { setUptoDate(""); applyUptoDate(""); }}>クリア</AppLink>
              </>
            ) : (
              <AppLink className="text-sm" onClick={() => applyUptoDate(DateWrapper.fromDate(new Date()).asSqlDate())}>設定</AppLink>
            )}
          </div>
        </div>

        <div className="flex items-center gap-1">
          <span className="whitespace-nowrap">発行日：</span>
          <EditableDate
            date={DateWrapper.fromSqlDate(issueDate)}
            onChange={(dw) => setIssueDate(dw.asSqlDate())}
          />
        </div>

        <div className="flex items-center gap-1">
          <span className="whitespace-nowrap">提出先：</span>
          <AppInput
            size="sm"
            className="w-[22em]"
            value={dataMap["提出先"] ?? ""}
            onChange={(e) => updateField("提出先", e.target.value)}
          />
        </div>

        <div>
          <div className="mb-1">データ：</div>
          <AppTextarea
            size="sm"
            className="w-[600px]"
            rows={8}
            value={dataSource}
            onChange={(e) => setDataSource(e.target.value)}
          />
          {dataSourceErrors.length > 0 && (
            <div className="text-[#e53e3e] border border-[#feb2b2] p-2 mt-1">
              {dataSourceErrors.map((err, i) => (
                <div key={i} className="text-sm">{err}</div>
              ))}
            </div>
          )}
          <div className="flex items-center gap-2 mt-1">
            <AppButton size="xs" onClick={doCapture}>指示書→データ</AppButton>
            <AppButton size="xs" onClick={() => void doRestore()}>データ→指示書</AppButton>
            <AppButton size="xs" onClick={doUpdateDates}>指示書日付更新</AppButton>
            <AppButton size="xs" onClick={doShinryouroku}>指示書→診療録</AppButton>
          </div>
        </div>

        <div>
          <AppButton size="sm" onClick={doCreate}>作成</AppButton>
        </div>

        <div>
          <AppLink className="text-sm" onClick={() => setShowInputs(!showInputs)}>
            {showInputs ? "インプットを隠す" : "インプットを表示"}
          </AppLink>
          {showInputs && (
            <div className="max-h-[40em] overflow-y-auto border border-gray-300 p-2 mt-1 grid grid-cols-[20em_20em] gap-x-[1em] gap-y-1">
              {inputFields.map((key) => (
                <div key={key} className="contents">
                  <div className="text-sm">{key}</div>
                  <AppInput
                    size="sm"
                    value={dataMap[key] ?? ""}
                    onChange={(e) => updateField(key, e.target.value)}
                  />
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {showPatientSearch && (
        <SelectPatientBySearchDialog
          isOpen={true}
          onClose={() => setShowPatientSearch(false)}
          onSelect={(p) => {
            applyPatient(p);
            setShowPatientSearch(false);
          }}
        />
      )}

      {printOps && (
        <DrawerDialog
          isOpen={true}
          ops={printOps}
          width={210}
          height={297}
          scale={2}
          kind="houmon-kango"
          title="訪問看護指示書"
          onClose={() => setPrintOps(null)}
        />
      )}
    </div>
  );
}
