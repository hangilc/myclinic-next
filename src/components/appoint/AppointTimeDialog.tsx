"use client";

import { useCallback, useEffect, useState } from "react";

import { addAppointTime, updateAppointTime } from "@/lib/api";
import {
  type AppointTimeTemplate,
  getAppointTimeTemplates,
  recordAppointTimeTemplate,
} from "@/lib/appoint/appoint-time-templates";
import type { AppointTime } from "@/lib/models/appoint-time";
import AppDialog from "@/components/ui-app/AppDialog";
import AppButton from "@/components/ui-app/AppButton";
import AppInput from "@/components/ui-app/AppInput";

interface AppointTimeDialogProps {
  isOpen: boolean;
  onClose: () => void;
  onChanged: () => void;
  date: string;
  siblings: AppointTime[];
  init?: AppointTime;
}

const timePattern = /^(\d{1,2}):(\d{1,2})$/;

function normalizeTime(raw: string): string | null {
  const m = raw.trim().match(timePattern);
  if (!m) return null;
  const h = parseInt(m[1], 10);
  const min = parseInt(m[2], 10);
  if (h < 0 || h > 23 || min < 0 || min > 59) return null;
  return `${String(h).padStart(2, "0")}:${String(min).padStart(2, "0")}:00`;
}

function overlaps(a: AppointTime, b: AppointTime): boolean {
  return !(a.untilTime <= b.fromTime || b.untilTime <= a.fromTime);
}

export default function AppointTimeDialog({
  isOpen,
  onClose,
  onChanged,
  date,
  siblings,
  init,
}: AppointTimeDialogProps) {
  const isEdit = init !== undefined;
  const [fromTime, setFromTime] = useState("");
  const [untilTime, setUntilTime] = useState("");
  const [kind, setKind] = useState("regular");
  const [capacity, setCapacity] = useState("1");
  const [errors, setErrors] = useState<string[]>([]);
  const [submitting, setSubmitting] = useState(false);
  const [templates, setTemplates] = useState<AppointTimeTemplate[]>([]);

  useEffect(() => {
    if (!isOpen) return;
    const tmpls = getAppointTimeTemplates();
    setTemplates(tmpls);
    const t = tmpls[0];
    if (init) {
      setFromTime(init.fromTime.substring(0, 5));
      setUntilTime(init.untilTime.substring(0, 5));
      setKind(t ? t.kind : init.kind);
      setCapacity(t ? String(t.capacity) : String(init.capacity));
    } else {
      setFromTime("");
      setUntilTime("");
      setKind(t ? t.kind : "regular");
      setCapacity(t ? String(t.capacity) : "1");
    }
    setErrors([]);
    setSubmitting(false);
  }, [isOpen, init]);

  const applyTemplate = (t: AppointTimeTemplate) => {
    setKind(t.kind);
    setCapacity(String(t.capacity));
  };

  const doEnter = useCallback(async () => {
    const errs: string[] = [];
    const from = normalizeTime(fromTime);
    if (!from) errs.push("開始時間の形式が正しくありません。");
    const until = normalizeTime(untilTime);
    if (!until) errs.push("終了時間の形式が正しくありません。");
    if (from && until && !(from < until)) {
      errs.push("開始時間は終了時間より前でなければなりません。");
    }
    const cap = parseInt(capacity, 10);
    if (!Number.isInteger(cap) || cap < 0) {
      errs.push("人数は0以上の整数を入力してください。");
    }
    if (kind.trim() === "") {
      errs.push("種類を入力してください。");
    }
    if (errs.length > 0) {
      setErrors(errs);
      return;
    }

    const candidate: AppointTime = {
      appointTimeId: init?.appointTimeId ?? 0,
      date,
      fromTime: from!,
      untilTime: until!,
      kind: kind.trim(),
      capacity: cap,
    };
    for (const s of siblings) {
      if (s.appointTimeId === candidate.appointTimeId) continue;
      if (overlaps(candidate, s)) {
        setErrors(["既存の予約枠と時間が重複します。"]);
        return;
      }
    }

    setSubmitting(true);
    setErrors([]);
    try {
      const ok = isEdit
        ? await updateAppointTime(candidate)
        : await addAppointTime(candidate);
      if (!ok) {
        setErrors([isEdit ? "予約枠の更新に失敗しました。" : "予約枠の追加に失敗しました。"]);
        return;
      }
      recordAppointTimeTemplate({ kind: candidate.kind, capacity: candidate.capacity });
      onChanged();
      onClose();
    } catch (e) {
      setErrors([
        (e as Error).message ||
          (isEdit ? "予約枠の更新に失敗しました。" : "予約枠の追加に失敗しました。"),
      ]);
    } finally {
      setSubmitting(false);
    }
  }, [
    fromTime,
    untilTime,
    kind,
    capacity,
    date,
    siblings,
    init,
    isEdit,
    onChanged,
    onClose,
  ]);

  return (
    <AppDialog
      open={isOpen}
      onClose={onClose}
      title={isEdit ? "予約枠編集" : "新規予約枠"}
      className="max-w-sm"
      footer={
        <>
          <AppButton
            size="sm"
            variant="primary"
            loading={submitting}
            onClick={() => void doEnter()}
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
      <form
        onSubmit={(e) => {
          e.preventDefault();
          void doEnter();
        }}
      >
        <div className="flex flex-col gap-3">
          {errors.length > 0 && (
            <div className="flex flex-col gap-1 text-[#e53e3e]">
              {errors.map((msg, i) => (
                <div key={i}>{msg}</div>
              ))}
            </div>
          )}
          {templates.length > 0 && (
            <div className="flex flex-wrap items-center gap-2">
              <div className="text-xs text-gray-600">最近の設定</div>
              {templates.map((t, i) => (
                <AppButton
                  key={`${t.kind}|${t.capacity}|${i}`}
                  size="xs"
                  variant="outline"
                  className="border-gray-400"
                  onClick={() => applyTemplate(t)}
                >
                  {t.kind} · {t.capacity}
                </AppButton>
              ))}
            </div>
          )}
          <div className="flex items-center gap-3">
            <div className="w-20 text-right">開始時間</div>
            <AppInput
              size="sm"
              className="w-32"
              placeholder="HH:MM"
              value={fromTime}
              onChange={(e) => setFromTime(e.target.value)}
              autoFocus
            />
          </div>
          <div className="flex items-center gap-3">
            <div className="w-20 text-right">終了時間</div>
            <AppInput
              size="sm"
              className="w-32"
              placeholder="HH:MM"
              value={untilTime}
              onChange={(e) => setUntilTime(e.target.value)}
            />
          </div>
          <div className="flex items-center gap-3">
            <div className="w-20 text-right">種類</div>
            <AppInput
              size="sm"
              className="w-48"
              value={kind}
              onChange={(e) => setKind(e.target.value)}
            />
          </div>
          <div className="flex items-center gap-3">
            <div className="w-20 text-right">人数</div>
            <AppInput
              size="sm"
              className="w-16"
              value={capacity}
              onChange={(e) => setCapacity(e.target.value)}
            />
          </div>
        </div>
      </form>
    </AppDialog>
  );
}
