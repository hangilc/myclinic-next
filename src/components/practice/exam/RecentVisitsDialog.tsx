"use client";

import { useEffect, useRef, useState } from "react";
import { listRecentVisitFull } from "@/lib/api";
import type { RecentVisitFull } from "@/lib/models/recent-visit-full";
import { useExamDispatch } from "./exam-state";
import AppDialog from "@/components/ui-app/AppDialog";
import AppButton from "@/components/ui-app/AppButton";
import AppSelectionItem from "@/components/ui-app/AppSelectionItem";

const itemsPerPage = 30;

interface RecentVisitsDialogProps {
  isOpen: boolean;
  onClose: () => void;
}

function formatPatientLabel(visitFull: RecentVisitFull) {
  const id = String(visitFull.patient.patientId).padStart(4, "0");
  const name = `${visitFull.patient.lastName}${visitFull.patient.firstName}`;
  const birthday = visitFull.patient.birthday
    ? visitFull.patient.birthday.slice(0, 10)
    : "";
  return `${id} ${name} ${birthday}`.trim();
}

export default function RecentVisitsDialog({
  isOpen,
  onClose
}: RecentVisitsDialogProps) {
  const dispatch = useExamDispatch();
  const [page, setPage] = useState(0);
  const [entries, setEntries] = useState<RecentVisitFull[]>([]);
  const [selectedVisitId, setSelectedVisitId] = useState<number | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const contentRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!isOpen) {
      return;
    }

    setPage(0);
    setSelectedVisitId(null);
    setEntries([]);
    setError(null);

    requestAnimationFrame(() => {
      contentRef.current?.focus();
    });
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen) {
      return;
    }

    let cancelled = false;
    setIsLoading(true);
    setError(null);

    void listRecentVisitFull(page * itemsPerPage, itemsPerPage)
      .then((data) => {
        if (cancelled) {
          return;
        }
        setEntries(data);
        setSelectedVisitId(data[0]?.visit.visitId ?? null);
      })
      .catch((err: unknown) => {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : "Failed to load");
        }
      })
      .finally(() => {
        if (!cancelled) {
          setIsLoading(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [isOpen, page]);

  function moveSelection(direction: 1 | -1) {
    if (entries.length === 0) {
      return;
    }

    const currentIndex = entries.findIndex(
      (entry) => entry.visit.visitId === selectedVisitId
    );
    const index = currentIndex === -1 ? 0 : currentIndex + direction;
    const nextIndex = Math.max(0, Math.min(entries.length - 1, index));
    setSelectedVisitId(entries[nextIndex].visit.visitId);
  }

  return (
    <AppDialog
      open={isOpen}
      onClose={onClose}
      title="最近の診察"
      className="max-w-md"
      footer={
        <>
          <AppButton
            size="sm"
            variant="primary"
            onClick={() => {
              const entry = entries.find(
                (item) => item.visit.visitId === selectedVisitId
              );
              if (entry) {
                void dispatch({ type: "start-patient", patientId: entry.patient.patientId, visitId: 0 });
              }
              onClose();
            }}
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
      <div
        ref={contentRef}
        tabIndex={0}
        className="outline-none"
        onKeyDown={(event) => {
          if (event.key === "ArrowDown") {
            event.preventDefault();
            moveSelection(1);
          } else if (event.key === "ArrowUp") {
            event.preventDefault();
            moveSelection(-1);
          } else if (event.key === "Enter") {
            event.preventDefault();
            if (selectedVisitId !== null) {
              const entry = entries.find(
                (item) => item.visit.visitId === selectedVisitId
              );
              if (entry) {
                void dispatch({ type: "start-patient", patientId: entry.patient.patientId, visitId: 0 });
              }
              onClose();
            }
          }
        }}
      >
        {isLoading ? (
          <div>Loading...</div>
        ) : error ? (
          <div className="text-[#e53e3e]">Error: {error}</div>
        ) : (
          <div className="flex flex-col max-h-75 overflow-y-auto">
            {entries.map((entry) => (
              <AppSelectionItem
                key={entry.visit.visitId}
                selected={entry.visit.visitId === selectedVisitId}
                onClick={() => setSelectedVisitId(entry.visit.visitId)}
              >
                {formatPatientLabel(entry)}
              </AppSelectionItem>
            ))}
          </div>
        )}

        <div className="flex flex-row gap-3 mt-4">
          <AppButton size="sm" onClick={() => setPage((cur) => Math.max(0, cur - 1))}>
            前へ
          </AppButton>
          <AppButton size="sm" onClick={() => setPage((cur) => cur + 1)}>
            次へ
          </AppButton>
        </div>
      </div>
    </AppDialog>
  );
}
