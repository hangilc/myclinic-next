import type { Patient } from "@/lib/models/patient";
import type { ScannerDevice } from "@/lib/drawer/print-api";

export function makePatientText(p: Patient | undefined): string {
  if (p == undefined) {
    return "（未選択）";
  } else {
    return `(${p.patientId}) ${p.lastName}${p.firstName}`;
  }
}

export function makeScannerText(d: ScannerDevice | undefined): string {
  if (d == undefined) {
    return "（未選択）";
  } else {
    return d.description;
  }
}
