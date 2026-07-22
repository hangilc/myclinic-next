"use client";

import { useState } from "react";
import type { Patient } from "@/lib/models/patient";
import TopBlock from "./TopBlock";
import WqTable from "./WqTable";
import PatientDialog from "./patient-dialog/PatientDialog";

interface CashierProps {
  admin?: boolean;
}

export default function Cashier({ admin = false }: CashierProps) {
  const [patientDialogPatient, setPatientDialogPatient] = useState<Patient | null>(null);

  function handleOpenPatient(patient: Patient) {
    setPatientDialogPatient(patient);
  }

  return (
    <div className="flex flex-col gap-3 p-4">
      <TopBlock onSelectPatient={handleOpenPatient} admin={admin} />
      <WqTable onOpenPatient={handleOpenPatient} />
      {patientDialogPatient && (
        <PatientDialog
          isOpen={true}
          patient={patientDialogPatient}
          onClose={() => setPatientDialogPatient(null)}
        />
      )}
    </div>
  );
}
