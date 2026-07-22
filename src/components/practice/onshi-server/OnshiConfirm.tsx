"use client";

import { useState } from "react";
import {
  onshiKakunin,
  type OnshiKakuninQuery,
  type OnshiResult,
  type ParsedResultItem,
} from "@/lib/onshi/onshi-confirm";
import { DateWrapper } from "@/lib/date-wrapper";
import EditableDate from "@/components/EditableDate";
import { listAllHoken, searchPatient } from "@/lib/api";
import type { Patient } from "@/lib/models/patient";
import type { Shahokokuho } from "@/lib/models/shahokokuho";
import type { Koukikourei } from "@/lib/models/koukikourei";
import type { Kouhi } from "@/lib/models/kouhi";
import HokenDisplay from "@/components/cashier/patient-dialog/HokenDisplay";
import AppDialog from "@/components/ui-app/AppDialog";
import AppButton from "@/components/ui-app/AppButton";
import AppInput from "@/components/ui-app/AppInput";
import AppLink from "@/components/ui-app/AppLink";

function padHokensha(s: string): string {
  let result = s;
  while (result.length < 8) {
    result = "0" + result;
  }
  return result;
}

function getTodayString(): string {
  return DateWrapper.fromDate(new Date()).asSqlDate();
}

function onshiDateRep(d: string): string {
  try {
    return DateWrapper.fromOnshiDate(d).format1();
  } catch {
    return d;
  }
}

function ResultItemDisplay({ item }: { item: ParsedResultItem }) {
  const rows: [string, string][] = [];

  function add(label: string, value: string | undefined) {
    if (value) rows.push([label, value]);
  }

  add("氏名", item.name?.replace("　", " "));
  add("よみ", item.nameKana);
  add("保険者証種類", item.insuredCardClassification);
  add("保険者番号", item.insurerNumber);
  add("保険者", item.insurerName);
  add("被保険者記号", item.insuredCardSymbol);
  add("被保険者番号", item.insuredIdentificationNumber);
  add("枝番", item.insuredBranchNumber);
  if (item.birthdate) add("生年月日", onshiDateRep(item.birthdate));
  add("本人・家族", item.personalFamilyClassification);
  add("世帯主", item.insuredName);
  add("別名", item.nameOfOther);
  add("別名よみ", item.nameOfOtherKana);
  add("性別", item.sex);
  add("性別２", item.sex2);
  add("郵便番号", item.postNumber);
  add("住所", item.address);
  if (item.insuredCertificateIssuanceDate) add("交付日", onshiDateRep(item.insuredCertificateIssuanceDate));
  if (item.insuredCardValidDate) add("期限開始", onshiDateRep(item.insuredCardValidDate));
  if (item.insuredCardExpirationDate) add("期限終了", onshiDateRep(item.insuredCardExpirationDate));
  if (item.koukikoureiFutanWari) add("後期高齢", `${item.koukikoureiFutanWari}割`);
  add("未就学", item.preschoolClassification);
  add("資格喪失事由", item.reasonOfLoss);
  if (item.elderlyRecipientCertificateDate) add("高齢交付日", onshiDateRep(item.elderlyRecipientCertificateDate));
  if (item.elderlyRecipientValidStartDate) add("高齢開始", onshiDateRep(item.elderlyRecipientValidStartDate));
  if (item.elderlyRecipientValidEndDate) add("高齢終了", onshiDateRep(item.elderlyRecipientValidEndDate));
  if (item.elderlyFutanWari) add("高齢負担割", `${item.elderlyFutanWari}割`);
  add("限度額同意", item.limitAppConsFlg);
  add("限度額同意時", item.limitAppConsTime);
  if (item.gendogaku) {
    add("限度額種類", item.gendogaku.classification);
    add("限度額分類", item.gendogaku.classificationFlag);
    if (item.gendogaku.date) add("限度額交付", onshiDateRep(item.gendogaku.date));
    if (item.gendogaku.validStartDate) add("限度額開始", onshiDateRep(item.gendogaku.validStartDate));
    if (item.gendogaku.validEndDate) add("限度額終了", onshiDateRep(item.gendogaku.validEndDate));
    add("限度額長期", item.gendogaku.longTermDate);
  }

  return (
    <div className="grid grid-cols-[auto_1fr] gap-0 text-sm">
      {rows.map(([label, value], i) => (
        <div key={i} className="contents">
          <div className="mr-2 whitespace-nowrap">{label}</div>
          <div>{value}</div>
        </div>
      ))}
    </div>
  );
}

export default function OnshiConfirm() {
  const [hokensha, setHokensha] = useState("");
  const [kigou, setKigou] = useState("");
  const [hihokensha, setHihokensha] = useState("");
  const [edaban, setEdaban] = useState("");
  const [birthdate, setBirthdate] = useState<DateWrapper | null>(null);
  const [limitConfirm, setLimitConfirm] = useState("1");
  const [confirmDate, setConfirmDate] = useState(getTodayString());
  const [result, setResult] = useState<OnshiResult | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchText, setSearchText] = useState("");
  const [searchResults, setSearchResults] = useState<Patient[] | null>(null);
  const [searchError, setSearchError] = useState<string | null>(null);
  const [searching, setSearching] = useState(false);
  const [selectedPatient, setSelectedPatient] = useState<Patient | null>(null);
  const [displayMode, setDisplayMode] = useState<"table" | "xml">("table");
  type PatientHokenEntry =
    | { kind: "shahokokuho"; value: Shahokokuho; borderColor: string }
    | { kind: "koukikourei"; value: Koukikourei; borderColor: string }
    | { kind: "kouhi"; value: Kouhi; borderColor: string };
  const [patientHokenList, setPatientHokenList] = useState<PatientHokenEntry[]>([]);

  function handleSelectHoken(entry: PatientHokenEntry) {
    if (entry.kind === "shahokokuho") {
      const h = entry.value;
      setHokensha(String(h.hokenshaBangou));
      setKigou(h.hihokenshaKigou);
      setHihokensha(h.hihokenshaBangou);
      setEdaban(h.edaban);
    } else if (entry.kind === "koukikourei") {
      const h = entry.value;
      setHokensha(h.hokenshaBangou);
      setKigou("");
      setHihokensha(h.hihokenshaBangou);
      setEdaban("");
    } else {
      return;
    }
    if (selectedPatient) {
      setBirthdate(DateWrapper.fromSqlDate(selectedPatient.birthday));
    }
    setSearchOpen(false);
  }

  async function handleSelectPatient(p: Patient) {
    setSelectedPatient(p);
    setSearchResults(null);
    setSearchError(null);
    setPatientHokenList([]);
    try {
      const [shahoList, koukiList, , kouhiList] = await listAllHoken(p.patientId);
      const entries: PatientHokenEntry[] = [
        ...koukiList.map((h) => ({
          kind: "koukikourei" as const,
          value: h,
          borderColor: "#dd6b20", // orange.500
        })),
        ...shahoList.map((h) => ({
          kind: "shahokokuho" as const,
          value: h,
          borderColor: "#3182ce", // blue.500
        })),
        ...kouhiList.map((h) => ({
          kind: "kouhi" as const,
          value: h,
          borderColor: "#a0aec0", // gray.400
        })),
      ];
      entries.sort((a, b) => {
        const kindOrder: Record<PatientHokenEntry["kind"], number> = {
          koukikourei: 0,
          shahokokuho: 1,
          kouhi: 2,
        };
        const k = kindOrder[a.kind] - kindOrder[b.kind];
        if (k !== 0) return k;
        return -a.value.validFrom.localeCompare(b.value.validFrom);
      });
      setPatientHokenList(entries);
    } catch (e) {
      setSearchError(e instanceof Error ? e.message : String(e));
    }
  }

  async function doPatientSearch() {
    const text = searchText.trim();
    if (!text) return;
    setSearchError(null);
    setSearchResults(null);
    setSearching(true);
    try {
      const patients = await searchPatient(text);
      setSearchResults(patients);
    } catch (e) {
      setSearchError(e instanceof Error ? e.message : String(e));
    } finally {
      setSearching(false);
    }
  }

  async function doConfirm() {
    setResult(null);
    setError(null);
    if (!birthdate) {
      setError("生年月日を入力してください。");
      return;
    }
    setLoading(true);
    try {
      const q: OnshiKakuninQuery = {
        hokensha: padHokensha(hokensha.trim()),
        hihokensha,
        birthdate: birthdate.asOnshiDate(),
        confirmationDate: confirmDate.replaceAll("-", ""),
        kigou: kigou || undefined,
        edaban: edaban || undefined,
        limitAppConsFlag: limitConfirm,
      };
      const r = await onshiKakunin(q);
      setResult(r);
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setLoading(false);
    }
  }

  return (
    <div>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          void doConfirm();
        }}
      >
        <div className="grid grid-cols-[auto_1fr] gap-1 items-center max-w-[400px]">
          <div className="text-sm">保険者番号<span className="text-[red]">*</span></div>
          <AppInput size="sm" value={hokensha} onChange={(e) => setHokensha(e.target.value)} />

          <div className="text-sm">被保険者記号</div>
          <AppInput size="sm" value={kigou} onChange={(e) => setKigou(e.target.value)} />

          <div className="text-sm">被保険者番号<span className="text-[red]">*</span></div>
          <AppInput size="sm" value={hihokensha} onChange={(e) => setHihokensha(e.target.value)} />

          <div className="text-sm">枝番</div>
          <AppInput size="sm" value={edaban} onChange={(e) => setEdaban(e.target.value)} />

          <div className="text-sm">生年月日<span className="text-[red]">*</span></div>
          <div className="my-1.5">
            {birthdate ? (
              <div className="flex items-center gap-2">
                <EditableDate date={birthdate} onChange={setBirthdate} variant="sm" />
                <AppLink className="text-sm" onClick={() => setBirthdate(null)}>
                  クリア
                </AppLink>
              </div>
            ) : (
              <div className="flex items-center gap-2">
                <div className="text-sm">（未設定）</div>
                <AppLink
                  className="text-sm"
                  onClick={() => setBirthdate(DateWrapper.fromSqlDate("2000-01-01"))}
                >
                  設定
                </AppLink>
              </div>
            )}
          </div>

          <div className="text-sm">限度額確認<span className="text-[red]">*</span></div>
          <div className="flex items-center gap-3">
            <label>
              <input type="radio" name="limit-confirm" value="0" checked={limitConfirm === "0"} onChange={() => setLimitConfirm("0")} />
              {" "}未同意
            </label>
            <label>
              <input type="radio" name="limit-confirm" value="1" checked={limitConfirm === "1"} onChange={() => setLimitConfirm("1")} />
              {" "}同意
            </label>
          </div>

          <div className="text-sm">確認日<span className="text-[red]">*</span></div>
          <AppInput size="sm" type="date" value={confirmDate} onChange={(e) => setConfirmDate(e.target.value)} />
        </div>

        <div className="flex items-center justify-end gap-2 mt-2 max-w-[400px]">
          <AppLink onClick={() => setSearchOpen(true)}>保険証検索</AppLink>
          <AppButton size="sm" type="submit" disabled={loading}>
            {loading ? "確認中..." : "確認"}
          </AppButton>
        </div>
      </form>

      {(error || (result && !(result.isValid && result.resultItem))) && (
        <div className="mt-3 p-2 max-w-[400px]">
          <div className="text-sm font-bold mb-1">資格確認失敗</div>
          <div className="text-sm text-[red]">{error || result?.errorMessage}</div>
        </div>
      )}

      {result && result.isValid && result.resultItem && displayMode === "table" && (
        <div className="mt-3 max-w-[400px] max-h-[300px] overflow-y-auto p-2">
          <div className="border border-[green] p-2 rounded-sm">
            <ResultItemDisplay item={result.resultItem} />
          </div>
        </div>
      )}

      {result && displayMode === "xml" && (
        <div className="mt-3 max-w-[400px] max-h-[300px] overflow-y-auto p-2">
          <pre className="border border-gray-400 p-2 rounded-sm text-xs font-mono whitespace-pre">
            {JSON.stringify(result.raw, null, 2)}
          </pre>
        </div>
      )}

      {result && (
        <div className="flex items-center gap-3 mt-2 max-w-[400px]">
          <label>
            <input
              type="radio"
              name="onshi-display-mode"
              value="table"
              checked={displayMode === "table"}
              onChange={() => setDisplayMode("table")}
            />
            {" "}表
          </label>
          <label>
            <input
              type="radio"
              name="onshi-display-mode"
              value="xml"
              checked={displayMode === "xml"}
              onChange={() => setDisplayMode("xml")}
            />
            {" "}XML
          </label>
        </div>
      )}

      <AppDialog
        open={searchOpen}
        onClose={() => setSearchOpen(false)}
        title="保険証検索"
        className="max-w-sm"
      >
        <div className="grid grid-cols-[auto_1fr] gap-2 items-center">
          <div className="text-sm">患者検索</div>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              void doPatientSearch();
            }}
          >
            <div className="flex items-center gap-2">
              <AppInput
                size="sm"
                autoFocus
                value={searchText}
                onChange={(e) => setSearchText(e.target.value)}
              />
              <AppButton size="sm" type="submit" disabled={searching}>
                {searching ? "検索中..." : "検索"}
              </AppButton>
            </div>
          </form>
        </div>
        {selectedPatient && (
          <div className="mt-3 p-2 border border-gray-300 rounded-sm">
            <div className="flex items-center gap-2 text-sm">
              <div>({selectedPatient.patientId})</div>
              <div>{selectedPatient.lastName} {selectedPatient.firstName}</div>
              <div className="text-gray-600">
                {DateWrapper.fromSqlDate(selectedPatient.birthday).format1()}
              </div>
            </div>
            {patientHokenList.length > 0 && (
              <div className="flex flex-col gap-2 mt-2 max-h-[300px] overflow-y-auto">
                {patientHokenList.map((entry, i) => (
                  <div
                    key={i}
                    className="border-2 rounded-md p-2"
                    style={{ borderColor: entry.borderColor }}
                  >
                    <HokenDisplay hoken={entry.value} />
                    <div className="flex justify-end mt-1">
                      <AppButton
                        size="xs"
                        variant="outline"
                        className="border-gray-400"
                        onClick={() => handleSelectHoken(entry)}
                        disabled={entry.kind === "kouhi"}
                      >
                        選択
                      </AppButton>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
        {searchError && (
          <div className="mt-3 p-2">
            <div className="text-sm text-[red]">{searchError}</div>
          </div>
        )}
        {searchResults && (
          <div className="mt-3 p-2 border border-gray-300 rounded-sm max-h-[300px] overflow-y-auto">
            {searchResults.length === 0 ? (
              <div className="text-sm">該当なし</div>
            ) : (
              <div className="flex flex-col gap-1">
                {searchResults.map((p) => (
                  <div
                    key={p.patientId}
                    className="flex items-center gap-2 text-sm px-1 rounded-sm cursor-pointer hover:bg-gray-200"
                    onClick={() => void handleSelectPatient(p)}
                  >
                    <div>({p.patientId})</div>
                    <div>{p.lastName} {p.firstName}</div>
                    <div className="text-gray-600">
                      {p.lastNameYomi} {p.firstNameYomi}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </AppDialog>
    </div>
  );
}
