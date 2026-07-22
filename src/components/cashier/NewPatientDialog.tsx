"use client";

import { useRef, useState } from "react";
import {
  enterKoukikourei,
  enterPatient,
  enterShahokokuho,
} from "@/lib/api";
import type { Patient } from "@/lib/models/patient";
import type { Shahokokuho } from "@/lib/models/shahokokuho";
import type { Koukikourei } from "@/lib/models/koukikourei";
import PatientForm, { type PatientFormRef } from "./PatientForm";
import NewPatientFromHokenDialog from "./NewPatientFromHokenDialog";
import AppDialog from "@/components/ui-app/AppDialog";
import AppButton from "@/components/ui-app/AppButton";
import AppLink from "@/components/ui-app/AppLink";

interface NewPatientDialogProps {
  isOpen: boolean;
  onClose: () => void;
  onCreated: (patient: Patient) => void;
}

export default function NewPatientDialog({
  isOpen,
  onClose,
  onCreated,
}: NewPatientDialogProps) {
  const [errors, setErrors] = useState<string[]>([]);
  const formRef = useRef<PatientFormRef>(null);
  const [fromHokenOpen, setFromHokenOpen] = useState(false);
  const [pendingHoken, setPendingHoken] = useState<
    Shahokokuho | Koukikourei | null
  >(null);

  async function handleEnter() {
    if (!formRef.current) return;
    const result = formRef.current.validate();
    if (result.errors.length > 0) {
      setErrors(result.errors);
      return;
    }
    try {
      const entered = await enterPatient({
        patientId: 0,
        ...result.value,
      });
      if (pendingHoken) {
        if ("shahokokuhoId" in pendingHoken) {
          await enterShahokokuho({
            ...pendingHoken,
            patientId: entered.patientId,
          });
        } else {
          await enterKoukikourei({
            ...pendingHoken,
            patientId: entered.patientId,
          });
        }
      }
      onCreated(entered);
    } catch (e) {
      setErrors([String(e)]);
    }
  }

  return (
    <>
      <AppDialog
        open={isOpen}
        onClose={onClose}
        title="新規患者入力"
        className="max-w-md text-lg leading-[1.4]"
        footer={
          <>
            <AppLink onClick={() => setFromHokenOpen(true)}>保険証から作成</AppLink>
            <AppButton size="sm" onClick={() => void handleEnter()}>入力</AppButton>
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
        <PatientForm ref={formRef} />
      </AppDialog>
      {fromHokenOpen && (
        <NewPatientFromHokenDialog
          isOpen={true}
          onClose={() => setFromHokenOpen(false)}
          onConfirmed={(patientDraft, hoken) => {
            formRef.current?.setValues(patientDraft);
            setPendingHoken(hoken);
            setErrors([]);
            setFromHokenOpen(false);
          }}
        />
      )}
    </>
  );
}
