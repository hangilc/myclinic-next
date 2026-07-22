"use client";

import { useState } from "react";
import AppDialog from "@/components/ui-app/AppDialog";
import AppButton from "@/components/ui-app/AppButton";
import AppInput from "@/components/ui-app/AppInput";
import AppLink from "@/components/ui-app/AppLink";
import type { Patient } from "@/lib/models/patient";
import type { Shahokokuho } from "@/lib/models/shahokokuho";
import type { Koukikourei } from "@/lib/models/koukikourei";
import EditableDate from "@/components/EditableDate";
import DatePickerPanel from "@/components/date-picker/DatePicker";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { DateWrapper } from "@/lib/date-wrapper";
import {
  onshiKakunin,
  type OnshiKakuninQuery,
  type OnshiResult,
  type ParsedResultItem,
} from "@/lib/onshi/onshi-confirm";
import { isKoukikourei } from "@/lib/rezept/helper";
import { convertHankakuKatakanaToZenkakuHiragana } from "@/lib/zenkaku";

// ---- helpers (ported from myclinic-ts onshi-patient.ts / onshi-hoken.ts) ----

function splitName(name: string): { lastName: string; firstName: string } {
  let i = name.indexOf("　");
  if (i < 0) i = name.indexOf(" ");
  if (i > 0) {
    return { lastName: name.substring(0, i), firstName: name.substring(i + 1) };
  }
  return { lastName: name, firstName: "" };
}

function splitYomi(kana: string): { lastNameYomi: string; firstNameYomi: string } {
  const i = kana.indexOf(" ");
  if (i > 0) {
    return {
      lastNameYomi: convertHankakuKatakanaToZenkakuHiragana(kana.substring(0, i)),
      firstNameYomi: convertHankakuKatakanaToZenkakuHiragana(kana.substring(i + 1)),
    };
  }
  return { lastNameYomi: convertHankakuKatakanaToZenkakuHiragana(kana), firstNameYomi: "" };
}

function onshiToPatient(ri: ParsedResultItem): Omit<Patient, "patientId"> & { patientId: number } {
  const name = ri.name ?? "";
  const kana = ri.nameKana ?? "";
  const { lastName, firstName } = splitName(name);
  const { lastNameYomi, firstNameYomi } = splitYomi(kana);
  const sex = ri.sex === "男" ? "M" : "F";
  // ri.birthdate is "yyyymmdd"
  const bd = ri.birthdate ?? "";
  const birthday =
    bd.length === 8 ? `${bd.substring(0, 4)}-${bd.substring(4, 6)}-${bd.substring(6, 8)}` : "";
  return {
    patientId: 0,
    lastName,
    firstName,
    lastNameYomi,
    firstNameYomi,
    sex,
    birthday,
    address: ri.address ?? "",
    phone: "",
  };
}

function onshiDateToSql(d: string | undefined): string | undefined {
  // Onshi dates come back as either yyyymmdd or yyyy-mm-dd; normalize to SQL.
  if (!d) return undefined;
  if (/^\d{8}$/.test(d)) {
    return `${d.substring(0, 4)}-${d.substring(4, 6)}-${d.substring(6, 8)}`;
  }
  return d;
}

function createHokenFromOnshiResult(
  patientId: number,
  ri: ParsedResultItem
): Shahokokuho | Koukikourei | string {
  const validFromOpt = onshiDateToSql(ri.insuredCardValidDate);
  if (!validFromOpt) return "保険証の有効期限開始日がありません。";
  const validFrom = validFromOpt;
  const validUpto = onshiDateToSql(ri.insuredCardExpirationDate) ?? "0000-00-00";
  const hokenshaBangouStr = ri.insurerNumber ?? "";
  if (hokenshaBangouStr === "") return "保険者番号が取得できません。";
  const hokenshaNumber = parseInt(hokenshaBangouStr);
  if (isNaN(hokenshaNumber)) return "保険者番号が数値でありません。" + hokenshaBangouStr;
  const hihokenshaBangou = ri.insuredIdentificationNumber ?? "";
  if (hihokenshaBangou === "") return "被保険者番号が取得できません。";

  if (isKoukikourei(hokenshaNumber)) {
    const futanWari = ri.koukikoureiFutanWari;
    if (futanWari === undefined) return "後期高齢保険の負担割合が取得できません。";
    const kouki: Koukikourei = {
      koukikoureiId: 0,
      patientId,
      hokenshaBangou: hokenshaBangouStr,
      hihokenshaBangou,
      futanWari,
      validFrom,
      validUpto,
    };
    return kouki;
  } else {
    const kigou = ri.insuredCardSymbol ?? "";
    if (ri.honninStore === undefined) return "本人・家族の情報が得られませんでした。";
    const honninStore = ri.honninStore;
    let koureiStore = 0;
    if (ri.elderlyFutanWari !== undefined) {
      koureiStore = ri.elderlyFutanWari;
    }
    const edaban = ri.insuredBranchNumber ?? "";
    const shaho: Shahokokuho = {
      shahokokuhoId: 0,
      patientId,
      hokenshaBangou: hokenshaNumber,
      hihokenshaKigou: kigou,
      hihokenshaBangou,
      honninStore,
      validFrom,
      validUpto,
      koureiStore,
      edaban,
    };
    return shaho;
  }
}

// ---- component ----

export type PatientDraft = Omit<Patient, "patientId">;

interface NewPatientFromHokenDialogProps {
  isOpen: boolean;
  onClose: () => void;
  onConfirmed: (
    patient: PatientDraft,
    hoken: Shahokokuho | Koukikourei,
  ) => void;
}

type Mode = "shahokokuho" | "koukikourei";

export default function NewPatientFromHokenDialog({
  isOpen,
  onClose,
  onConfirmed,
}: NewPatientFromHokenDialogProps) {
  const [mode, setMode] = useState<Mode>("shahokokuho");
  const [birthday, setBirthday] = useState<DateWrapper | null>(null);
  const [hokensha, setHokensha] = useState("");
  const [hihokensha, setHihokensha] = useState("");
  const [hihokenshaKigou, setHihokenshaKigou] = useState("");
  const [edaban, setEdaban] = useState("");
  const [phone, setPhone] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [birthdayPickerOpen, setBirthdayPickerOpen] = useState(false);

  function buildQuery(): OnshiKakuninQuery | string {
    const h = hokensha.trim();
    if (!h) return "保険者番号が入力されていません。";
    const hi = hihokensha.trim();
    if (!hi) return "被保険者番号が入力されていません。";
    const ph = phone.trim();
    if (!ph) return "電話番号が入力されていません。";
    if (!birthday) return "生年月日が入力されていません。";
    return {
      hokensha: h,
      hihokensha: hi,
      birthdate: birthday.asSqlDate(),
      confirmationDate: DateWrapper.today().asSqlDate(),
      kigou: mode === "shahokokuho" && hihokenshaKigou !== "" ? hihokenshaKigou : undefined,
      edaban: mode === "shahokokuho" && edaban !== "" ? edaban : undefined,
      limitAppConsFlag: "1",
    };
  }

  async function handleEnter() {
    setError("");
    const query = buildQuery();
    if (typeof query === "string") {
      setError(query);
      return;
    }
    setBusy(true);
    try {
      const result: OnshiResult = await onshiKakunin(query);
      if (!result.isValid || !result.resultItem) {
        setError(result.errorMessage || "オンライン資格確認に失敗しました。");
        return;
      }
      const ri = result.resultItem;
      const patientDraft = onshiToPatient(ri);
      patientDraft.phone = phone.trim();
      const hoken = createHokenFromOnshiResult(0, ri);
      if (typeof hoken === "string") {
        setError(hoken);
        return;
      }
      const { patientId: _ignored, ...patientFields } = patientDraft;
      onConfirmed(patientFields, hoken);
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  }

  return (
    <AppDialog
      open={isOpen}
      onClose={onClose}
      title="保険証から患者登録"
      className="max-w-md text-lg leading-[1.4]"
      footer={
        <>
          <AppButton size="sm" onClick={() => void handleEnter()} disabled={busy}>
            入力
          </AppButton>
          <AppButton size="sm" variant="outline" onClick={onClose} disabled={busy}>
            キャンセル
          </AppButton>
        </>
      }
    >
      <div className="flex flex-col gap-3">
        <div className="flex items-center gap-4">
          <label>
            <input
              type="radio"
              name="mode"
              checked={mode === "shahokokuho"}
              onChange={() => setMode("shahokokuho")}
            />{" "}
            社保国保
          </label>
          <label>
            <input
              type="radio"
              name="mode"
              checked={mode === "koukikourei"}
              onChange={() => setMode("koukikourei")}
            />{" "}
            後期高齢
          </label>
        </div>
        {error !== "" && (
          <div className="border border-[red] text-[red] p-2">
            <div>{error}</div>
          </div>
        )}
        <div className="grid grid-cols-[auto_1fr] gap-2 items-center">
          <div className="text-right">生年月日</div>
          {birthday ? (
            <div className="flex items-center gap-2">
              <EditableDate date={birthday} onChange={setBirthday} />
              <AppLink className="text-sm" onClick={() => setBirthday(null)}>
                クリア
              </AppLink>
            </div>
          ) : (
            <div className="flex items-center gap-2">
              <div>（未入力）</div>
              <Popover open={birthdayPickerOpen} onOpenChange={setBirthdayPickerOpen}>
                <PopoverTrigger
                  render={
                    <button
                      type="button"
                      className="text-[#007bff] cursor-pointer select-none hover:underline hover:underline-offset-[3px] text-sm"
                    >
                      設定
                    </button>
                  }
                />
                <PopoverContent align="start" className="w-auto p-2">
                  <DatePickerPanel
                    anchor={DateWrapper.today()}
                    onEnter={(dw) => {
                      setBirthdayPickerOpen(false);
                      setBirthday(dw);
                    }}
                    onCancel={() => setBirthdayPickerOpen(false)}
                  />
                </PopoverContent>
              </Popover>
            </div>
          )}
          <div className="text-right">保険者番号</div>
          <AppInput
            size="sm"
            className="w-[12em]"
            value={hokensha}
            onChange={(e) => setHokensha(e.target.value)}
          />
          {mode === "shahokokuho" && (
            <>
              <div className="text-right">被保険者記号</div>
              <AppInput
                size="sm"
                className="w-[10em]"
                value={hihokenshaKigou}
                onChange={(e) => setHihokenshaKigou(e.target.value)}
              />
            </>
          )}
          <div className="text-right">被保険者番号</div>
          <AppInput
            size="sm"
            className="w-[10em]"
            value={hihokensha}
            onChange={(e) => setHihokensha(e.target.value)}
          />
          {mode === "shahokokuho" && (
            <>
              <div className="text-right">枝番</div>
              <AppInput
                size="sm"
                className="w-[6em]"
                value={edaban}
                onChange={(e) => setEdaban(e.target.value)}
              />
            </>
          )}
          <div className="text-right">電話番号</div>
          <AppInput
            size="sm"
            className="w-[12em]"
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
          />
        </div>
      </div>
    </AppDialog>
  );
}
