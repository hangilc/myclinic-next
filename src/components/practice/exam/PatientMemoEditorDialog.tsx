"use client";

import { useEffect, useState } from "react";
import type { Patient } from "@/lib/models/patient";
import { updatePatient } from "@/lib/api";
import { useExamState, useExamDispatch } from "./exam-state";
import AppDialog from "@/components/ui-app/AppDialog";
import AppButton from "@/components/ui-app/AppButton";
import AppTextarea from "@/components/ui-app/AppTextarea";

const VALID_KEYS = ["onshi-name", "rezept-name", "main-disease", "email"];

interface PatientMemoEditorDialogProps {
  isOpen: boolean;
  onClose: () => void;
  patient: Patient;
}

function createMemoValue(memo: Record<string, unknown> | undefined): string {
  const value: Record<string, unknown> = {
    "onshi-name": null,
    "rezept-name": null,
    "main-disease": null,
    "email": null,
  };
  if (memo) {
    Object.assign(value, memo);
  }
  return JSON.stringify(value, (_k, v) => (v === undefined ? null : v), 2);
}

function validateMemo(
  input: string,
): { ok: true; value: Record<string, unknown> } | { ok: false; error: string } {
  const trimmed = input.trim() === "" ? "{}" : input;
  try {
    const json = JSON.parse(trimmed);
    const cleaned: Record<string, string> = {};
    for (const key of Object.keys(json)) {
      if (!VALID_KEYS.includes(key)) {
        return { ok: false, error: `invalid key: ${key}` };
      }
      const v = json[key];
      if (v === null || v === undefined) {
        // skip null/undefined keys
      } else if (typeof v === "string") {
        cleaned[key] = v;
      } else {
        return {
          ok: false,
          error: `unexpected entry (string or null expected): ${key}: ${v}`,
        };
      }
    }
    return { ok: true, value: cleaned };
  } catch {
    return { ok: false, error: "invalid JSON" };
  }
}

export default function PatientMemoEditorDialog({
  isOpen,
  onClose,
  patient,
}: PatientMemoEditorDialogProps) {
  const [memoValue, setMemoValue] = useState("");
  const [error, setError] = useState<string | undefined>(undefined);
  const { currentPatient } = useExamState();
  const dispatch = useExamDispatch();

  useEffect(() => {
    if (isOpen) {
      setMemoValue(createMemoValue(patient.memo as Record<string, unknown> | undefined));
      setError(undefined);
    }
  }, [isOpen, patient]);

  async function handleEnter() {
    const result = validateMemo(memoValue);
    if (!result.ok) {
      setError(result.error);
      return;
    }
    const updated: Patient = { ...patient, memo: result.value };
    await updatePatient(updated);
    if (currentPatient) {
      void dispatch({ type: "update-current-patient", patient: updated });
    }
    onClose();
  }

  return (
    <AppDialog
      open={isOpen}
      onClose={onClose}
      title="患者メモ編集"
      className="max-w-[400px]"
      footer={
        <>
          <AppButton size="sm" onClick={() => void handleEnter()}>
            入力
          </AppButton>
          <AppButton size="sm" variant="outline" onClick={onClose}>
            キャンセル
          </AppButton>
        </>
      }
    >
      <AppTextarea
        value={memoValue}
        onChange={(e) => setMemoValue(e.target.value)}
        rows={12}
        className="text-sm font-mono"
      />
      {error && (
        <div className="mt-2 text-[#e53e3e] p-2 text-sm">
          {error}
        </div>
      )}
    </AppDialog>
  );
}
