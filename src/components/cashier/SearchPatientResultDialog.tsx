"use client";

import { useEffect, useRef, useState } from "react";
import type { Patient } from "@/lib/models/patient";
import AppDialog from "@/components/ui-app/AppDialog";
import AppButton from "@/components/ui-app/AppButton";

interface SearchPatientResultDialogProps {
  isOpen: boolean;
  results: Patient[];
  onSelect: (patient: Patient) => void;
  onClose: () => void;
}

function formatPatientLabel(p: Patient): string {
  const id = String(p.patientId).padStart(4, "0");
  return `(${id}) ${p.lastName}${p.firstName}`;
}

export default function SearchPatientResultDialog({
  isOpen,
  results,
  onSelect,
  onClose,
}: SearchPatientResultDialogProps) {
  const sorted = [...results].sort((a, b) => {
    const c = a.lastNameYomi.localeCompare(b.lastNameYomi);
    return c !== 0 ? c : a.firstNameYomi.localeCompare(b.firstNameYomi);
  });

  const [selectedId, setSelectedId] = useState<number | null>(null);
  const itemRefs = useRef<Record<number, HTMLDivElement | null>>({});
  const navRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setSelectedId(sorted[0]?.patientId ?? null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [results]);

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
      title="患者検索結果"
      className="max-w-sm text-lg leading-[1.4]"
      footer={
        <>
          <AppButton
            size="sm"
            variant={selectedId !== null ? "primary" : "default"}
            disabled={selectedId === null}
            onClick={handleSubmit}
          >
            選択
          </AppButton>
          <AppButton size="sm" variant="outline" onClick={onClose}>
            キャンセル
          </AppButton>
        </>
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
        <form onSubmit={(e) => { e.preventDefault(); handleSubmit(); }}>
          {sorted.length === 0 ? (
            <div>（該当患者がありません）</div>
          ) : (
            <div className="flex flex-col gap-1 max-h-[200px] overflow-y-auto">
              {sorted.map((p) => (
                <div
                  key={p.patientId}
                  ref={(el: HTMLDivElement | null) => { itemRefs.current[p.patientId] = el; }}
                  className={`px-2 py-1 cursor-pointer hover:bg-gray-100 ${
                    p.patientId === selectedId ? "bg-gray-200" : ""
                  }`}
                  onClick={() => setSelectedId(p.patientId)}
                  onDoubleClick={() => onSelect(p)}
                >
                  {formatPatientLabel(p)}
                </div>
              ))}
            </div>
          )}
          <input type="submit" hidden />
        </form>
      </div>
    </AppDialog>
  );
}
