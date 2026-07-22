"use client";

import { useCallback, useEffect, useState } from "react";
import { countVisitByPatient, listVisitEx } from "@/lib/api";
import type { VisitEx } from "@/lib/models/visit-ex";
import Record from "./Record";
import { usePatientDialogState } from "./PatientDialogContext";
import AppDialog from "@/components/ui-app/AppDialog";
import AppButton from "@/components/ui-app/AppButton";

const ITEMS_PER_PAGE = 10;

interface RecordListProps {
  isOpen: boolean;
  onClose: () => void;
}

export default function RecordList({ isOpen, onClose }: RecordListProps) {
  const { patient } = usePatientDialogState();
  const [records, setRecords] = useState<VisitEx[]>([]);
  const [page, setPage] = useState(0);
  const [totalPages, setTotalPages] = useState(0);

  const loadPage = useCallback(
    async (p: number) => {
      const items = await listVisitEx(
        patient.patientId,
        ITEMS_PER_PAGE * p,
        ITEMS_PER_PAGE
      );
      setRecords(items);
      setPage(p);
    },
    [patient.patientId]
  );

  useEffect(() => {
    if (!isOpen) return;
    void (async () => {
      const total = await countVisitByPatient(patient.patientId);
      setTotalPages(Math.ceil(total / ITEMS_PER_PAGE));
      await loadPage(0);
    })();
  }, [isOpen, patient.patientId, loadPage]);

  return (
    <AppDialog
      open={isOpen}
      onClose={onClose}
      title="診療録"
      className="max-w-lg text-lg leading-[1.4]"
    >
      <div className="flex flex-col gap-2">
        <div className="flex items-center justify-center gap-2">
          <AppButton
            size="xs"
            disabled={page <= 0}
            onClick={() => void loadPage(page - 1)}
          >
            前へ
          </AppButton>
          <div>
            {page + 1} / {totalPages || 1}
          </div>
          <AppButton
            size="xs"
            disabled={page >= totalPages - 1}
            onClick={() => void loadPage(page + 1)}
          >
            次へ
          </AppButton>
        </div>
        <div>
          ({patient.patientId}) {patient.lastName}{patient.firstName}
        </div>
        <div className="max-h-[500px] overflow-y-auto">
          {records.map((rec) => (
            <Record key={rec.visitId} visit={rec} />
          ))}
        </div>
      </div>
    </AppDialog>
  );
}
