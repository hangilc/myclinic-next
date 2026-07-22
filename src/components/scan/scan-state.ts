import type { Patient } from "@/lib/models/patient";
import type { ScannerDevice } from "@/lib/drawer/print-api";
import { printApi } from "@/lib/drawer/print-api";
import {
  savePatientImage,
  deletePatientImage,
  renamePatientImage,
} from "@/lib/api";
import { kindChoices } from "./kind-choices";
import { makeUploadFileName } from "./make-upload-file-name";
import type { TaskQueue } from "@/lib/task-queue";

export type UploadStatus = "not-yet" | "success" | "failure";

export interface ScannedDocData {
  id: number;
  scannedImageFile: string;
  patientId: number;
  kind: string;
  date: Date;
  index: number;
  uploadStatus: UploadStatus;
}

let nextDocId = 1;

export function createDocData(
  scannedImageFile: string,
  patientId: number,
  kind: string,
  date: Date,
  index: number,
): ScannedDocData {
  return {
    id: nextDocId++,
    scannedImageFile,
    patientId,
    kind,
    date,
    index,
    uploadStatus: "not-yet",
  };
}

export function getUploadFileName(doc: ScannedDocData): string {
  return makeUploadFileName(doc.patientId, doc.kind, doc.date, doc.index);
}

export function getScannedImageUrl(doc: ScannedDocData): string {
  return printApi.scannedFileUrl(doc.scannedImageFile);
}

export interface ScanBlockState {
  patient: Patient | undefined;
  scanDevice: ScannerDevice | undefined;
  kindKey: string;
  docs: ScannedDocData[];
  isScanning: boolean;
  scanPct: number;
  resolution: number;
  scanDate: Date | undefined;
}

export const initialScanBlockState: ScanBlockState = {
  patient: undefined,
  scanDevice: undefined,
  kindKey: "その他",
  docs: [],
  isScanning: false,
  scanPct: 0,
  resolution: 100,
  scanDate: undefined,
};

export type ScanBlockAction =
  | { type: "set-patient"; patient: Patient }
  | { type: "set-device"; device: ScannerDevice }
  | { type: "set-kind-key"; key: string }
  | { type: "set-scanning"; value: boolean }
  | { type: "set-scan-pct"; pct: number }
  | { type: "set-resolution"; resolution: number }
  | { type: "set-docs"; docs: ScannedDocData[] }
  | { type: "add-doc"; doc: ScannedDocData }
  | { type: "clear-docs" };

export function scanBlockReducer(
  state: ScanBlockState,
  action: ScanBlockAction,
): ScanBlockState {
  switch (action.type) {
    case "set-patient":
      return { ...state, patient: action.patient };
    case "set-device":
      return { ...state, scanDevice: action.device };
    case "set-kind-key":
      return { ...state, kindKey: action.key };
    case "set-scanning":
      return { ...state, isScanning: action.value };
    case "set-scan-pct":
      return { ...state, scanPct: action.pct };
    case "set-resolution":
      return { ...state, resolution: action.resolution };
    case "set-docs":
      return { ...state, docs: action.docs };
    case "add-doc":
      return { ...state, docs: [...state.docs, action.doc] };
    case "clear-docs":
      return { ...state, docs: [] };
  }
}

export function getScanKind(state: ScanBlockState): string {
  return kindChoices[state.kindKey] || "image";
}

export function hasUnUploaded(docs: ScannedDocData[]): boolean {
  return docs.some((d) => d.uploadStatus !== "success");
}

export function canScan(
  state: ScanBlockState,
  isScannerAvailable: (deviceId: string) => boolean,
): boolean {
  if (!state.patient) return false;
  if (!state.scanDevice) return false;
  return isScannerAvailable(state.scanDevice.deviceId);
}

// Async action creators

export function doSetPatient(
  patient: Patient,
  docsRef: { current: ScannedDocData[] },
  dispatch: React.Dispatch<ScanBlockAction>,
  tq: TaskQueue,
) {
  tq.append(async () => {
    const docs = docsRef.current;
    await Promise.all(
      docs.map(async (d) => {
        if (d.uploadStatus === "success") {
          await deletePatientImage(d.patientId, getUploadFileName(d));
        }
        d.patientId = patient.patientId;
        d.uploadStatus = "not-yet";
      }),
    );
    dispatch({ type: "set-patient", patient });
    dispatch({ type: "set-docs", docs: [...docs] });
  });
}

export function doSetKindKey(
  key: string,
  docsRef: { current: ScannedDocData[] },
  dispatch: React.Dispatch<ScanBlockAction>,
  tq: TaskQueue,
) {
  const kind = kindChoices[key] || "image";
  tq.append(async () => {
    const docs = docsRef.current;
    await Promise.all(
      docs.map(async (d) => {
        if (d.uploadStatus === "success") {
          await deletePatientImage(d.patientId, getUploadFileName(d));
        }
        d.kind = kind;
        d.uploadStatus = "not-yet";
      }),
    );
    dispatch({ type: "set-kind-key", key });
    dispatch({ type: "set-docs", docs: [...docs] });
  });
}

export function doStartScan(
  state: ScanBlockState,
  docsRef: { current: ScannedDocData[] },
  dispatch: React.Dispatch<ScanBlockAction>,
  tq: TaskQueue,
  getScanner: (deviceId: string) => boolean,
  releaseScanner: (deviceId: string) => void,
) {
  const device = state.scanDevice;
  if (!device) {
    alert("スキャナーが設定されていません。");
    return;
  }
  if (!state.patient) {
    alert("患者が選択されていません。");
    return;
  }
  const patientId = state.patient.patientId;
  const kind = getScanKind(state);
  const scanDate = state.scanDate ?? new Date();

  if (!getScanner(device.deviceId)) {
    alert("スキャナーを使用できません。");
    return;
  }

  dispatch({ type: "set-scanning", value: true });
  dispatch({ type: "set-scan-pct", pct: 0 });

  printApi
    .scan(
      device.deviceId,
      (loaded, total) => {
        dispatch({ type: "set-scan-pct", pct: (loaded / total) * 100 });
      },
      state.resolution,
    )
    .then((img) => {
      tq.append(async () => {
        const index = docsRef.current.length + 1;
        const doc = createDocData(img, patientId, kind, scanDate, index);
        docsRef.current = [...docsRef.current, doc];
        dispatch({ type: "set-docs", docs: [...docsRef.current] });
      });
    })
    .catch((ex) => {
      console.error("scan-error", ex);
    })
    .finally(() => {
      releaseScanner(device.deviceId);
      dispatch({ type: "set-scanning", value: false });
    });
}

export function doReScan(
  data: ScannedDocData,
  state: ScanBlockState,
  docsRef: { current: ScannedDocData[] },
  dispatch: React.Dispatch<ScanBlockAction>,
  tq: TaskQueue,
  getScanner: (deviceId: string) => boolean,
  releaseScanner: (deviceId: string) => void,
) {
  const device = state.scanDevice;
  if (!device) {
    alert("スキャナーが設定されていません。");
    return;
  }
  const docId = data.id;
  const patientId = data.patientId;
  const prevUploadName = getUploadFileName(data);

  if (!getScanner(device.deviceId)) {
    alert("スキャナーを使用できません。");
    return;
  }

  dispatch({ type: "set-scanning", value: true });
  dispatch({ type: "set-scan-pct", pct: 0 });

  printApi
    .scan(
      device.deviceId,
      (loaded, total) => {
        dispatch({ type: "set-scan-pct", pct: (loaded / total) * 100 });
      },
      state.resolution,
    )
    .then((img) => {
      tq.append(async () => {
        const docs = docsRef.current;
        const i = docs.findIndex((d) => d.id === docId);
        if (i >= 0) {
          const d = docs[i];
          if (d.uploadStatus === "success") {
            await deletePatientImage(patientId, prevUploadName);
          }
          await printApi.deleteScannedFile(d.scannedImageFile);
          d.scannedImageFile = img;
          d.uploadStatus = "not-yet";
          dispatch({ type: "set-docs", docs: [...docs] });
        }
      });
    })
    .catch((ex) => {
      console.error("scan-error", ex);
    })
    .finally(() => {
      releaseScanner(device.deviceId);
      dispatch({ type: "set-scanning", value: false });
    });
}

export function doDeleteDoc(
  data: ScannedDocData,
  docsRef: { current: ScannedDocData[] },
  dispatch: React.Dispatch<ScanBlockAction>,
  tq: TaskQueue,
) {
  if (!confirm("このスキャン文書を削除しますか？")) return;
  const docId = data.id;
  tq.append(async () => {
    const docs = docsRef.current;
    const i = docs.findIndex((d) => d.id === docId);
    if (i >= 0) {
      const d = docs[i];
      if (d.uploadStatus === "success") {
        await deletePatientImage(d.patientId, getUploadFileName(d));
      }
      await printApi.deleteScannedFile(d.scannedImageFile);
      for (let j = i + 1; j < docs.length; j++) {
        const dj = docs[j];
        const src = getUploadFileName(dj);
        dj.index = j;
        if (dj.uploadStatus === "success") {
          await renamePatientImage(dj.patientId, src, getUploadFileName(dj));
        }
      }
      docs.splice(i, 1);
      docsRef.current = docs;
      dispatch({ type: "set-docs", docs: [...docs] });
    }
  });
}

export function doUpload(
  docsRef: { current: ScannedDocData[] },
  dispatch: React.Dispatch<ScanBlockAction>,
  tq: TaskQueue,
) {
  tq.append(async () => {
    const docs = docsRef.current;
    await Promise.all(
      docs
        .filter((d) => d.uploadStatus !== "success")
        .map(async (d) => {
          const bytes = await printApi.getScannedFile(d.scannedImageFile);
          try {
            await savePatientImage(d.patientId, getUploadFileName(d), bytes);
            d.uploadStatus = "success";
          } catch (ex) {
            console.error(ex);
            d.uploadStatus = "failure";
          }
        }),
    );
    dispatch({ type: "set-docs", docs: [...docs] });
  });
}

export function doDeleteScannedImages(
  docsRef: { current: ScannedDocData[] },
  dispatch: React.Dispatch<ScanBlockAction>,
  tq: TaskQueue,
) {
  tq.append(async () => {
    const docs = docsRef.current;
    await Promise.all(
      docs.map((d) => printApi.deleteScannedFile(d.scannedImageFile)),
    );
    docsRef.current = [];
    dispatch({ type: "clear-docs" });
  });
}
