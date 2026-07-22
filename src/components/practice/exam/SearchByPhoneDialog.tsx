"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { searchPatientByPhone } from "@/lib/api";
import type { Patient } from "@/lib/models/patient";
import { useExamDispatch } from "./exam-state";
import AppDialog from "@/components/ui-app/AppDialog";
import AppButton from "@/components/ui-app/AppButton";
import AppInput from "@/components/ui-app/AppInput";
import AppSelectionItem from "@/components/ui-app/AppSelectionItem";

interface SearchByPhoneDialogProps {
  isOpen: boolean;
  onClose: () => void;
}

function formatPatientLabel(patient: Patient) {
  const id = String(patient.patientId).padStart(4, "0");
  return `(${id}) ${patient.lastName}${patient.firstName} ${patient.phone}`;
}

export default function SearchByPhoneDialog({
  isOpen,
  onClose
}: SearchByPhoneDialogProps) {
  const dispatch = useExamDispatch();
  const [searchText, setSearchText] = useState("");
  const [patients, setPatients] = useState<Patient[]>([]);
  const [selectedPatientId, setSelectedPatientId] = useState<number | null>(
    null
  );
  const [lastSearchedText, setLastSearchedText] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const listRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!isOpen) {
      return;
    }
    setSearchText("");
    setPatients([]);
    setSelectedPatientId(null);
    setLastSearchedText("");
  }, [isOpen]);

  useEffect(() => {
    if (selectedPatientId === null) {
      return;
    }
    const index = patients.findIndex(
      (p) => p.patientId === selectedPatientId
    );
    if (index === -1) {
      return;
    }
    const el = listRef.current?.children[index] as HTMLElement | undefined;
    el?.scrollIntoView({ block: "nearest" });
  }, [selectedPatientId, patients]);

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
      const result = await searchPatientByPhone(text);
      setPatients(result);
      setSelectedPatientId(result[0]?.patientId ?? null);
      setLastSearchedText(text);
    } finally {
      setIsLoading(false);
    }
  }, [searchText]);

  const startPatient = useCallback(
    (patient: Patient) => {
      void dispatch({
        type: "start-patient",
        patientId: patient.patientId,
        visitId: 0,
      });
      onClose();
    },
    [dispatch, onClose]
  );

  const moveSelection = useCallback(
    (delta: number) => {
      if (patients.length === 0) {
        return;
      }
      const currentIndex = patients.findIndex(
        (p) => p.patientId === selectedPatientId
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

  return (
    <AppDialog
      open={isOpen}
      onClose={onClose}
      title="電話番号で検索"
      className="max-w-sm"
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
                (p) => p.patientId === selectedPatientId
              );
              if (patient) {
                startPatient(patient);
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
      <div className="flex flex-col gap-3">
        <form
          onSubmit={(event) => {
            event.preventDefault();
            if (
              selectedPatientId !== null &&
              searchText.trim() === lastSearchedText
            ) {
              const p = patients.find(
                (p) => p.patientId === selectedPatientId
              );
              if (p) {
                startPatient(p);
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
              placeholder="電話番号"
              autoFocus
            />
            <AppButton type="submit" size="sm" loading={isLoading}>
              検索
            </AppButton>
          </div>
        </form>

        <div ref={listRef} className="flex flex-col max-h-100 overflow-y-auto">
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
