"use client";

import { useEffect, useRef, useState } from "react";
import type { Patient } from "@/lib/models/patient";
import { DateWrapper } from "@/lib/date-wrapper";
import AppDialog from "@/components/ui-app/AppDialog";
import AppButton from "@/components/ui-app/AppButton";

interface SelectExistingPatientDialogProps {
  isOpen: boolean;
  candidates: Patient[];
  onSelect: (patient: Patient) => void;
  onClose: () => void;
}

function formatPatientLabel(p: Patient): string {
  const id = String(p.patientId).padStart(4, "0");
  return `(${id}) ${p.lastName}${p.firstName}`;
}

function formatBirthday(s: string): string {
  try {
    return DateWrapper.from(s).render(
      (d) => `${d.gengou}${d.nen}年${d.month}月${d.day}日`,
    );
  } catch {
    return s;
  }
}

function sexRep(s: string): string {
  return s === "M" ? "男" : s === "F" ? "女" : s;
}

function PatientDetails({
  patient,
  onConfirm,
}: {
  patient: Patient;
  onConfirm: () => void;
}) {
  const onshiName = patient.memo?.["onshi-name"] as string | undefined;
  return (
    <div className="mt-3 p-2 border border-gray-300 text-sm">
      <div className="grid grid-cols-[auto_1fr] gap-x-2 gap-y-1">
        <div className="text-gray-600">患者番号</div>
        <div>{patient.patientId}</div>
        <div className="text-gray-600">氏名</div>
        <div>
          {patient.lastName} {patient.firstName}
        </div>
        <div className="text-gray-600">よみ</div>
        <div>
          {patient.lastNameYomi} {patient.firstNameYomi}
        </div>
        <div className="text-gray-600">性別</div>
        <div>{sexRep(patient.sex)}</div>
        <div className="text-gray-600">生年月日</div>
        <div>{formatBirthday(patient.birthday)}</div>
        {patient.address && (
          <>
            <div className="text-gray-600">住所</div>
            <div>{patient.address}</div>
          </>
        )}
        {patient.phone && (
          <>
            <div className="text-gray-600">電話</div>
            <div>{patient.phone}</div>
          </>
        )}
        {onshiName && (
          <>
            <div className="text-gray-600">オン資名</div>
            <div>{onshiName}</div>
          </>
        )}
      </div>
      <div className="mt-3 flex justify-end">
        <AppButton size="sm" variant="primary" onClick={onConfirm}>
          この患者で間違いありません
        </AppButton>
      </div>
    </div>
  );
}

export default function SelectExistingPatientDialog({
  isOpen,
  candidates,
  onSelect,
  onClose,
}: SelectExistingPatientDialogProps) {
  const sorted = [...(candidates ?? [])].sort((a, b) => {
    const c = a.lastNameYomi.localeCompare(b.lastNameYomi);
    return c !== 0 ? c : a.firstNameYomi.localeCompare(b.firstNameYomi);
  });

  const [selectedId, setSelectedId] = useState<number | null>(null);
  const itemRefs = useRef<Record<number, HTMLDivElement | null>>({});
  const navRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setSelectedId(sorted[0]?.patientId ?? null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [candidates]);

  useEffect(() => {
    if (isOpen) navRef.current?.focus();
  }, [isOpen]);

  useEffect(() => {
    if (selectedId !== null) {
      itemRefs.current[selectedId]?.scrollIntoView({ block: "nearest" });
    }
  }, [selectedId]);

  function handleSubmit() {
    const p = sorted.find((p) => p.patientId === selectedId);
    if (p) onSelect(p);
  }

  return (
    <AppDialog
      open={isOpen}
      onClose={onClose}
      title="既存患者から選択"
      className="max-w-sm text-lg leading-[1.4]"
      footer={
        <AppButton size="sm" variant="outline" onClick={onClose}>
          キャンセル
        </AppButton>
      }
    >
      <div
        ref={navRef}
        tabIndex={-1}
        className="outline-none"
        onKeyDown={(e) => {
          if (sorted.length === 0) return;
          if (e.key === "ArrowDown" || e.key === "ArrowUp") {
            e.preventDefault();
            const idx = sorted.findIndex((p) => p.patientId === selectedId);
            const next =
              e.key === "ArrowDown"
                ? Math.min(idx + 1, sorted.length - 1)
                : Math.max(idx - 1, 0);
            setSelectedId(sorted[next].patientId);
          } else if (e.key === "Enter") {
            e.preventDefault();
            handleSubmit();
          }
        }}
      >
        {sorted.length === 0 ? (
          <div>（同じ生年月日の患者がありません）</div>
        ) : (
          <>
            <div className="flex flex-col max-h-60 overflow-y-auto select-none">
              {sorted.map((p) => (
                <div
                  key={p.patientId}
                  ref={(el: HTMLDivElement | null) => {
                    itemRefs.current[p.patientId] = el;
                  }}
                  className={`px-2 cursor-pointer hover:bg-gray-100 ${
                    p.patientId === selectedId ? "bg-gray-200" : ""
                  }`}
                  onClick={() => setSelectedId(p.patientId)}
                  onDoubleClick={() => onSelect(p)}
                >
                  {formatPatientLabel(p)}
                </div>
              ))}
            </div>
            {(() => {
              const selected = sorted.find((p) => p.patientId === selectedId);
              return selected ? (
                <PatientDetails
                  patient={selected}
                  onConfirm={() => onSelect(selected)}
                />
              ) : null;
            })()}
          </>
        )}
      </div>
    </AppDialog>
  );
}
