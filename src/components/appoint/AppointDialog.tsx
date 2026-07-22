"use client";

import { useCallback, useEffect, useMemo, useState } from "react";

import AppCheckbox from "@/components/ui-app/AppCheckbox";
import AppDialog from "@/components/ui-app/AppDialog";
import AppButton from "@/components/ui-app/AppButton";
import AppInput from "@/components/ui-app/AppInput";
import {
  cancelAppoint,
  registerAppoint,
  searchPatient,
  updateAppoint,
} from "@/lib/api";
import { parseAppointMemo } from "@/lib/appoint/appoint-memo";
import { DateWrapper } from "@/lib/date-wrapper";
import type { AppointTimeData } from "@/lib/appoint/appoint-time-data";
import type { Appoint } from "@/lib/models/appoint";
import type { Patient } from "@/lib/models/patient";

interface AppointDialogProps {
  isOpen: boolean;
  onClose: () => void;
  onChanged: () => void;
  data: AppointTimeData;
  init?: Appoint;
}

function padId(id: number): string {
  return String(id).padStart(4, "0");
}

function formatAppointTimeText(data: AppointTimeData): string {
  const d = DateWrapper.fromSqlDate(data.appointTime.date);
  const datePart = `${d.getMonth()}月${d.getDay()}日（${d.getYoubi()}）`;
  const [fh, fm] = data.appointTime.fromTime.split(":");
  const [uh, um] = data.appointTime.untilTime.split(":");
  return `${datePart}${parseInt(fh, 10)}時${parseInt(fm, 10)}分 - ${parseInt(uh, 10)}時${parseInt(um, 10)}分`;
}

function birthdayRep(birthday: string): string {
  if (!birthday) return "";
  try {
    const d = DateWrapper.fromSqlDate(birthday);
    return `${d.getGengou()}${d.getNen()}年${d.getMonth()}月${d.getDay()}日生`;
  } catch {
    return "";
  }
}

function composeMemo(memoString: string, tags: string[]): string {
  const pre = tags.length === 0 ? "" : `{{${tags.join("、")}}}`;
  return `${pre}${memoString}`;
}

export default function AppointDialog({
  isOpen,
  onClose,
  onChanged,
  data,
  init,
}: AppointDialogProps) {
  const isEdit = init !== undefined;
  const [searchText, setSearchText] = useState("");
  const [results, setResults] = useState<Patient[]>([]);
  const [patientId, setPatientId] = useState(0);
  const [memoInput, setMemoInput] = useState("");
  const [kenshinChecked, setKenshinChecked] = useState(false);
  const [followingChecked, setFollowingChecked] = useState(false);
  const [errors, setErrors] = useState<string[]>([]);
  const [submitting, setSubmitting] = useState(false);

  const hasFollowingVacant = data.followingVacant != undefined;

  const tags = useMemo(() => {
    const list: string[] = [];
    if (kenshinChecked) list.push("健診");
    return list;
  }, [kenshinChecked]);

  useEffect(() => {
    if (!isOpen) return;
    if (init) {
      const { memoString, tags: initTags } = parseAppointMemo(init.memo ?? "");
      setSearchText(init.patientName);
      setPatientId(init.patientId);
      setMemoInput(memoString);
      setKenshinChecked(initTags.includes("健診"));
    } else {
      setSearchText("");
      setPatientId(0);
      setMemoInput("");
      setKenshinChecked(false);
    }
    setResults([]);
    setFollowingChecked(false);
    setErrors([]);
    setSubmitting(false);
  }, [isOpen, init]);

  useEffect(() => {
    if (!kenshinChecked) {
      setFollowingChecked(false);
    }
  }, [kenshinChecked]);

  const doPatientSearch = useCallback(async () => {
    const t = searchText.trim();
    if (t === "") return;
    const found = await searchPatient(t);
    if (found.length === 0) {
      alert("該当患者がありません。");
      setResults([]);
    } else if (found.length === 1) {
      const p = found[0];
      setSearchText(`${p.lastName} ${p.firstName}`);
      setPatientId(p.patientId);
      setResults([]);
    } else {
      setResults(found);
    }
  }, [searchText]);

  const selectPatient = useCallback((p: Patient) => {
    setSearchText(`${p.lastName} ${p.firstName}`);
    setPatientId(p.patientId);
    setResults([]);
  }, []);

  const validate = useCallback((): string[] => {
    const errs: string[] = [];
    if (searchText.trim() === "") errs.push("患者名が入力されていません。");
    return errs;
  }, [searchText]);

  const registerNewAppoint = useCallback(
    async (appointTimeId: number, appointTags: string[]): Promise<boolean> => {
      try {
        await registerAppoint({
          appointId: 0,
          appointTimeId,
          patientName: searchText.trim(),
          patientId,
          memo: composeMemo(memoInput, appointTags),
        });
        return true;
      } catch (e) {
        setErrors([(e as Error).message || "予約の登録に失敗しました。"]);
        return false;
      }
    },
    [searchText, patientId, memoInput],
  );

  const doNewEnter = useCallback(async () => {
    const errs = validate();
    if (errs.length > 0) {
      setErrors(errs);
      return;
    }
    const ok = await registerNewAppoint(data.appointTime.appointTimeId, tags);
    if (!ok) return;
    if (followingChecked) {
      const following = data.followingVacant;
      if (!following) {
        setErrors(["診察枠を登録できません。"]);
        return;
      }
      const ok2 = await registerNewAppoint(
        following.appointTimeId,
        tags.filter((t) => t !== "健診"),
      );
      if (!ok2) return;
    }
    onChanged();
    onClose();
  }, [
    validate,
    registerNewAppoint,
    data,
    tags,
    followingChecked,
    onChanged,
    onClose,
  ]);

  const doUpdate = useCallback(async () => {
    if (!init) return;
    const errs = validate();
    if (errs.length > 0) {
      setErrors(errs);
      return;
    }
    try {
      const ok = await updateAppoint({
        appointId: init.appointId,
        appointTimeId: data.appointTime.appointTimeId,
        patientName: searchText.trim(),
        patientId,
        memo: composeMemo(memoInput, tags),
      });
      if (!ok) {
        setErrors(["変更の登録に失敗しました。"]);
        return;
      }
    } catch (e) {
      setErrors([(e as Error).message || "変更の登録に失敗しました。"]);
      return;
    }
    onChanged();
    onClose();
  }, [
    init,
    validate,
    data,
    searchText,
    patientId,
    memoInput,
    tags,
    onChanged,
    onClose,
  ]);

  const doEnter = useCallback(async () => {
    setSubmitting(true);
    setErrors([]);
    try {
      if (isEdit) {
        await doUpdate();
      } else {
        await doNewEnter();
      }
    } finally {
      setSubmitting(false);
    }
  }, [isEdit, doUpdate, doNewEnter]);

  const doCancel = useCallback(async () => {
    if (!init) return;
    if (!confirm("この予約を削除していいですか？")) return;
    setSubmitting(true);
    setErrors([]);
    try {
      await cancelAppoint(init.appointId);
      onChanged();
      onClose();
    } catch (e) {
      setErrors([(e as Error).message || "予約の削除に失敗しました。"]);
    } finally {
      setSubmitting(false);
    }
  }, [init, onChanged, onClose]);

  return (
    <AppDialog
      open={isOpen}
      onClose={onClose}
      title={isEdit ? "診察予約編集" : "診察予約入力"}
      className="max-w-md"
      footer={
        <>
          {isEdit && (
            <AppButton
              size="sm"
              variant="outline"
              className="border-gray-400 text-[#e53e3e] mr-auto"
              onClick={() => void doCancel()}
              loading={submitting}
            >
              予約取消
            </AppButton>
          )}
          <AppButton
            size="sm"
            variant="primary"
            onClick={() => void doEnter()}
            loading={submitting}
            disabled={searchText.trim() === ""}
          >
            {isEdit ? "変更入力" : "入力"}
          </AppButton>
          <AppButton
            size="sm"
            variant="outline"
            className="border-gray-400"
            onClick={onClose}
          >
            キャンセル
          </AppButton>
        </>
      }
    >
      <div className="flex flex-col gap-3">
        <div>{formatAppointTimeText(data)}</div>
        {errors.length > 0 && (
          <div className="flex flex-col gap-1 text-[#e53e3e]">
            {errors.map((e, i) => (
              <div key={i}>{e}</div>
            ))}
          </div>
        )}
        <div className="flex items-start gap-3">
          <div className="w-16 text-right pt-1.5">患者名</div>
          <div className="flex flex-1 flex-col gap-1">
            <form
              onSubmit={(e) => {
                e.preventDefault();
                void doPatientSearch();
              }}
            >
              <div className="flex items-center gap-2">
                <AppInput
                  size="sm"
                  className="flex-1"
                  value={searchText}
                  onChange={(e) => setSearchText(e.target.value)}
                  autoFocus
                />
                <AppButton
                  type="submit"
                  size="sm"
                  variant="outline"
                  className="border-gray-400"
                >
                  検索
                </AppButton>
              </div>
            </form>
            {results.length > 0 && (
              <div className="flex flex-col border border-gray-300 max-h-40 overflow-y-auto">
                {results.map((p) => (
                  <div
                    key={p.patientId}
                    className={`px-2 py-1 cursor-pointer hover:bg-gray-100 ${
                      p.patientId === patientId ? "bg-gray-200" : ""
                    }`}
                    onClick={() => selectPatient(p)}
                  >
                    ({padId(p.patientId)}){" "}
                    <span className="font-bold">
                      {p.lastName}
                      {p.firstName}
                    </span>{" "}
                    <span>{birthdayRep(p.birthday)}</span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
        <div className="flex items-center gap-3">
          <div className="w-16 text-right">患者番号</div>
          <div>{patientId === 0 ? "" : String(patientId)}</div>
        </div>
        <div className="flex items-center gap-3">
          <div className="w-16 text-right">メモ</div>
          <AppInput
            size="sm"
            className="flex-1"
            value={memoInput}
            onChange={(e) => setMemoInput(e.target.value)}
          />
        </div>
        <div className="flex items-center gap-3">
          <div className="w-16 text-right">タグ</div>
          <div className="flex items-center gap-3">
            <AppCheckbox
              checked={kenshinChecked}
              onCheckedChange={({ checked }) =>
                setKenshinChecked(checked === true)
              }
            >
              健診
            </AppCheckbox>
            {!isEdit && kenshinChecked && hasFollowingVacant && (
              <AppCheckbox
                checked={followingChecked}
                onCheckedChange={({ checked }) =>
                  setFollowingChecked(checked === true)
                }
              >
                診察も
              </AppCheckbox>
            )}
          </div>
        </div>
      </div>
    </AppDialog>
  );
}
