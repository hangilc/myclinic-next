"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { Loader2 } from "lucide-react";
import { listWqueueFull } from "@/lib/api";
import type { WqueueFull } from "@/lib/models/wqueue-full";
import { useExamDispatch } from "./exam-state";
import AppDialog from "@/components/ui-app/AppDialog";
import AppButton from "@/components/ui-app/AppButton";
import AppSelectionItem from "@/components/ui-app/AppSelectionItem";

const eligibleStates = new Set([0, 1, 4]);

interface SelectRegisteredPatientDialogProps {
  isOpen: boolean;
  onClose: () => void;
}

export default function SelectRegisteredPatientDialog({
  isOpen,
  onClose
}: SelectRegisteredPatientDialogProps) {
  const dispatch = useExamDispatch();
  const [entries, setEntries] = useState<WqueueFull[]>([]);
  const [selectedVisitId, setSelectedVisitId] = useState<number | null>(null);
  const [isLoading, setIsLoading] = useState(false);

  const visibleEntries = useMemo(
    () => entries.filter((entry) => eligibleStates.has(entry.wqueue.waitState)),
    [entries]
  );

  useEffect(() => {
    if (!isOpen) {
      return;
    }

    let cancelled = false;
    setIsLoading(true);

    void listWqueueFull()
      .then((data) => {
        if (cancelled) {
          return;
        }
        setEntries(data);
        const firstVisible = data.find((entry) =>
          eligibleStates.has(entry.wqueue.waitState)
        );
        setSelectedVisitId(firstVisible?.visit.visitId ?? null);
      })
      .finally(() => {
        if (!cancelled) {
          setIsLoading(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [isOpen]);

  const doSubmit = useCallback(async () => {
    const entry = entries.find((item) => item.visit.visitId === selectedVisitId);
    if (entry) {
      await dispatch({
        type: "start-patient",
        patientId: entry.patient.patientId,
        visitId: entry.visit.visitId,
      });
    }
    onClose();
  }, [entries, selectedVisitId, dispatch, onClose]);

  useEffect(() => {
    if (!isOpen) return;
    function handleKeyDown(e: KeyboardEvent) {
      if (e.key === "ArrowDown" || e.key === "ArrowUp") {
        if (visibleEntries.length === 0) return;
        e.preventDefault();
        const currentIdx = visibleEntries.findIndex(
          (entry) => entry.visit.visitId === selectedVisitId
        );
        const delta = e.key === "ArrowDown" ? 1 : -1;
        const base = currentIdx < 0 ? 0 : currentIdx + delta;
        const nextIdx = Math.max(0, Math.min(visibleEntries.length - 1, base));
        setSelectedVisitId(visibleEntries[nextIdx].visit.visitId);
      } else if (e.key === "Enter") {
        if (selectedVisitId == null) return;
        e.preventDefault();
        void doSubmit();
      }
    }
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isOpen, visibleEntries, selectedVisitId, doSubmit]);

  return (
    <AppDialog
      open={isOpen}
      onClose={onClose}
      title="受付患者選択"
      className="max-w-sm"
      footer={
        <>
          <AppButton
            size="sm"
            variant={selectedVisitId !== null ? "primary" : "default"}
            onClick={() => void doSubmit()}
            disabled={selectedVisitId === null}
          >
            選択
          </AppButton>
          <AppButton size="sm" variant="outline" onClick={onClose}>
            キャンセル
          </AppButton>
        </>
      }
    >
      {isLoading ? (
        <Loader2 className="animate-spin" size={20} />
      ) : visibleEntries.length > 0 ? (
        <div className="flex flex-col max-h-70 overflow-y-auto">
          {visibleEntries.map((entry) => (
            <AppSelectionItem
              key={entry.visit.visitId}
              selected={entry.visit.visitId === selectedVisitId}
              onClick={() => setSelectedVisitId(entry.visit.visitId)}
            >
              {`${entry.patient.lastName}${entry.patient.firstName}`}
            </AppSelectionItem>
          ))}
        </div>
      ) : (
        <div>（受付患者なし）</div>
      )}
    </AppDialog>
  );
}
