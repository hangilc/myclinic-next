"use client";

import { useEffect, useRef, useState } from "react";
import {
  countVisitByPatient,
  deletePatient,
  getPatient,
  updatePatient,
} from "@/lib/api";
import type { Patient } from "@/lib/models/patient";
import PatientForm, { type PatientFormRef } from "../PatientForm";
import {
  usePatientDialogDispatch,
  usePatientDialogState,
} from "./PatientDialogContext";
import ConflictDialog from "./ConflictDialog";
import { checkConflict, type FieldDiff, type FieldSpec } from "./conflict";
import AppDialog from "@/components/ui-app/AppDialog";
import AppButton from "@/components/ui-app/AppButton";
import AppLink from "@/components/ui-app/AppLink";

// TODO: remove conflict check after migrating updatePatient to server-side
// version compare-and-swap (option 1 in the design discussion).
const PATIENT_CONFLICT_FIELDS: FieldSpec<Patient>[] = [
  { key: "lastName", label: "姓" },
  { key: "firstName", label: "名" },
  { key: "lastNameYomi", label: "姓よみ" },
  { key: "firstNameYomi", label: "名よみ" },
  { key: "sex", label: "性別" },
  { key: "birthday", label: "生年月日" },
  { key: "address", label: "住所" },
  { key: "phone", label: "電話" },
];

interface EditPatientDialogProps {
  isOpen: boolean;
  onClose: () => void;
  onDeleted?: () => void;
}

export default function EditPatientDialog({
  isOpen,
  onClose,
  onDeleted,
}: EditPatientDialogProps) {
  const { patient } = usePatientDialogState();
  const dispatch = usePatientDialogDispatch();
  const [errors, setErrors] = useState<string[]>([]);
  const [isSubmitClicked, setIsSubmitClicked] = useState(false);
  const formRef = useRef<PatientFormRef>(null);
  // Snapshot of the patient as it was when the dialog opened. Used to detect
  // external updates at save time.
  const snapshotRef = useRef<Patient | null>(null);
  const [conflictDiffs, setConflictDiffs] = useState<FieldDiff[] | null>(null);
  const [pendingEdit, setPendingEdit] = useState<Patient | null>(null);
  const [visitCount, setVisitCount] = useState<number | null>(null);

  useEffect(() => {
    if (isOpen) {
      snapshotRef.current = patient;
      setConflictDiffs(null);
      setPendingEdit(null);
    }
  }, [isOpen, patient]);

  useEffect(() => {
    if (!isOpen) return;
    let cancelled = false;
    setVisitCount(null);
    void (async () => {
      try {
        const count = await countVisitByPatient(patient.patientId);
        if (!cancelled) setVisitCount(count);
      } catch {
        if (!cancelled) setVisitCount(null);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [isOpen, patient.patientId]);

  function handleChange() {
    if (isSubmitClicked && formRef.current) {
      const result = formRef.current.validate();
      setErrors(result.errors);
    }
  }

  async function doUpdate(data: Patient) {
    await updatePatient(data);
    const updated = await getPatient(data.patientId);
    await dispatch({ type: "set-patient", patient: updated });
    onClose();
  }

  async function handleUpdate() {
    if (!formRef.current) return;
    setIsSubmitClicked(true);
    const result = formRef.current.validate();
    if (result.errors.length > 0) {
      setErrors(result.errors);
      return;
    }
    const edited: Patient = {
      ...(snapshotRef.current ?? patient),
      patientId: patient.patientId,
      ...result.value,
    };
    try {
      const snapshot = snapshotRef.current;
      if (snapshot) {
        const current = await getPatient(patient.patientId);
        const diffs = checkConflict(
          snapshot,
          current,
          edited,
          PATIENT_CONFLICT_FIELDS
        );
        if (diffs.length > 0) {
          setPendingEdit(edited);
          setConflictDiffs(diffs);
          return;
        }
      }
      await doUpdate(edited);
    } catch (e) {
      setErrors([String(e)]);
    }
  }

  async function handleAcceptExternal() {
    try {
      const updated = await getPatient(patient.patientId);
      await dispatch({ type: "set-patient", patient: updated });
      setConflictDiffs(null);
      setPendingEdit(null);
      onClose();
    } catch (e) {
      setErrors([String(e)]);
      setConflictDiffs(null);
    }
  }

  async function handleForceOverwrite() {
    if (!pendingEdit) return;
    const data = pendingEdit;
    setConflictDiffs(null);
    setPendingEdit(null);
    try {
      await doUpdate(data);
    } catch (e) {
      setErrors([String(e)]);
    }
  }

  function handleConflictCancel() {
    setConflictDiffs(null);
    setPendingEdit(null);
  }

  async function handleDelete() {
    if (visitCount == null || visitCount > 0) return;
    if (!confirm("この患者を削除していいですか？")) return;
    try {
      await deletePatient(patient.patientId);
      onDeleted?.();
      onClose();
    } catch (e) {
      setErrors([String(e)]);
    }
  }

  return (
    <>
      <AppDialog
        open={isOpen}
        onClose={onClose}
        title="患者編集"
        className="max-w-md text-lg leading-[1.4]"
        footer={
          <>
            {visitCount === 0 && (
              <AppLink onClick={() => void handleDelete()}>削除</AppLink>
            )}
            <AppButton size="sm" onClick={() => void handleUpdate()}>入力</AppButton>
            <AppButton size="sm" variant="outline" onClick={onClose}>キャンセル</AppButton>
          </>
        }
      >
        {errors.length > 0 && (
          <div className="text-[#e53e3e] mb-2">
            {errors.map((e, i) => (
              <div key={i}>{e}</div>
            ))}
          </div>
        )}
        <div className="grid grid-cols-[auto_1fr] gap-2 items-center mb-2">
          <div className="text-right">患者番号</div>
          <div>{patient.patientId}</div>
        </div>
        <PatientForm
          ref={formRef}
          onChange={handleChange}
          init={{
            lastName: patient.lastName,
            firstName: patient.firstName,
            lastNameYomi: patient.lastNameYomi,
            firstNameYomi: patient.firstNameYomi,
            sex: patient.sex,
            birthday: patient.birthday,
            address: patient.address,
            phone: patient.phone,
          }}
        />
      </AppDialog>
      {conflictDiffs && (
        <ConflictDialog
          isOpen={true}
          diffs={conflictDiffs}
          onAcceptExternal={() => void handleAcceptExternal()}
          onForceOverwrite={() => void handleForceOverwrite()}
          onCancel={handleConflictCancel}
        />
      )}
    </>
  );
}
