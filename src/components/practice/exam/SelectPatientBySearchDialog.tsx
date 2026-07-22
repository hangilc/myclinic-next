"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { searchPatient } from "@/lib/api";
import type { Patient } from "@/lib/models/patient";
import { useExamDispatch } from "./exam-state";
import AppDialog from "@/components/ui-app/AppDialog";
import AppButton from "@/components/ui-app/AppButton";
import AppInput from "@/components/ui-app/AppInput";
import AppSelectionItem from "@/components/ui-app/AppSelectionItem";

interface SelectPatientBySearchDialogProps {
  isOpen: boolean;
  onClose: () => void;
  onSelect?: (patient: Patient) => void;
}

function formatPatientLabel(patient: Patient) {
  const id = String(patient.patientId).padStart(4, "0");
  return `(${id}) ${patient.lastName}${patient.firstName}`;
}

export default function SelectPatientBySearchDialog({
  isOpen,
  onClose,
  onSelect,
}: SelectPatientBySearchDialogProps) {
  const dispatch = useExamDispatch();
  const [searchText, setSearchText] = useState("");
  const [patients, setPatients] = useState<Patient[]>([]);
  const [selectedPatientId, setSelectedPatientId] = useState<number | null>(
    null
  );
  const [isLoading, setIsLoading] = useState(false);
  const [lastSearchedText, setLastSearchedText] = useState("");
  const listRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (selectedPatientId === null) {
      return;
    }
    const index = patients.findIndex(
      (item) => item.patientId === selectedPatientId
    );
    if (index === -1) {
      return;
    }
    const el = listRef.current?.children[index] as HTMLElement | undefined;
    el?.scrollIntoView({ block: "nearest" });
  }, [selectedPatientId, patients]);

  useEffect(() => {
    if (!isOpen) {
      return;
    }
    setSearchText("");
    setPatients([]);
    setSelectedPatientId(null);
    setLastSearchedText("");
  }, [isOpen]);

  const handleSearch = useCallback(async () => {
    const text = searchText.trim();
    if (!text) {
      setPatients([]);
      setSelectedPatientId(null);
      setLastSearchedText("");
      return;
    }

    setIsLoading(true);
    try {
      const result = await searchPatient(text);
      setPatients(result);
      setSelectedPatientId(result[0]?.patientId ?? null);
      setLastSearchedText(text);
    } finally {
      setIsLoading(false);
    }
  }, [searchText]);

  const moveSelection = useCallback(
    (delta: number) => {
      if (patients.length === 0) {
        return;
      }
      const currentIndex = patients.findIndex(
        (item) => item.patientId === selectedPatientId
      );
      let nextIndex: number;
      if (currentIndex === -1) {
        nextIndex = delta > 0 ? 0 : patients.length - 1;
      } else {
        nextIndex = Math.min(
          patients.length - 1,
          Math.max(0, currentIndex + delta)
        );
      }
      setSelectedPatientId(patients[nextIndex].patientId);
    },
    [patients, selectedPatientId]
  );

  const selectPatient = useCallback(
    (patient: Patient) => {
      if (onSelect) {
        onSelect(patient);
      } else {
        void dispatch({
          type: "start-patient",
          patientId: patient.patientId,
          visitId: 0,
        });
      }
      onClose();
    },
    [onSelect, dispatch, onClose]
  );

  return (
    <AppDialog
      open={isOpen}
      onClose={onClose}
      title="患者検索"
      className="max-w-md"
      onKeyDown={(event) => {
        if (event.key === "ArrowDown") {
          event.preventDefault();
          moveSelection(1);
        } else if (event.key === "ArrowUp") {
          event.preventDefault();
          moveSelection(-1);
        }
      }}
      footer={
        <>
          <AppButton
            size="sm"
            variant={selectedPatientId !== null ? "primary" : "default"}
            onClick={() => {
              const patient = patients.find(
                (item) => item.patientId === selectedPatientId
              );
              if (patient) {
                selectPatient(patient);
              } else {
                onClose();
              }
            }}
            disabled={selectedPatientId === null}
          >
            選択
          </AppButton>
          <AppButton size="sm" variant="outline" onClick={onClose}>
            キャンセル
          </AppButton>
        </>
      }
    >
      <div className="flex flex-col gap-2">
        <form
          onSubmit={(event) => {
            event.preventDefault();
            if (
              selectedPatientId !== null &&
              searchText.trim() === lastSearchedText
            ) {
              const p = patients.find((p) => p.patientId === selectedPatientId);
              if (p) {
                selectPatient(p);
                return;
              }
            }
            void handleSearch();
          }}
        >
          <div className="flex items-center gap-2">
            <AppInput
              value={searchText}
              onChange={(event) => setSearchText(event.target.value)}
              placeholder="患者名 or 患者番号"
              autoFocus
            />
            <AppButton type="submit" size="sm" loading={isLoading}>
              検索
            </AppButton>
          </div>
        </form>

        <div ref={listRef} className="flex flex-col max-h-55 overflow-y-auto">
          {patients.map((patient) => (
            <AppSelectionItem
              key={patient.patientId}
              selected={patient.patientId === selectedPatientId}
              onClick={() => setSelectedPatientId(patient.patientId)}
            >
              {formatPatientLabel(patient)}
            </AppSelectionItem>
          ))}
        </div>
      </div>
    </AppDialog>
  );
}
