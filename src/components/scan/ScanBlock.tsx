"use client";

import { useEffect, useReducer, useRef, useState } from "react";
import { printApi, type ScannerDevice } from "@/lib/drawer/print-api";
import { searchPatient, getConfig } from "@/lib/api";
import type { Patient } from "@/lib/models/patient";
import { TaskQueue } from "@/lib/task-queue";
import SearchPatientResultDialog from "@/components/cashier/SearchPatientResultDialog";
import { useScannerContext } from "./scanner-context";
import { kindChoices } from "./kind-choices";
import { makePatientText, makeScannerText } from "./misc";
import {
  type ScannedDocData,
  scanBlockReducer,
  initialScanBlockState,
  canScan as checkCanScan,
  hasUnUploaded,
  doSetPatient,
  doSetKindKey,
  doStartScan,
  doReScan,
  doDeleteDoc,
  doUpload,
  doDeleteScannedImages,
} from "./scan-state";
import ScannedDocItem from "./ScannedDocItem";
import ScanProgress from "./ScanProgress";
import AppButton from "@/components/ui-app/AppButton";
import AppInput from "@/components/ui-app/AppInput";

interface ScanBlockProps {
  remove: () => void;
}

// Native <select> styled to match AppInput.
const selectCls =
  "h-8 max-w-[200px] border border-gray-500 rounded-md px-2 text-sm bg-white";

export default function ScanBlock({ remove }: ScanBlockProps) {
  const [state, dispatch] = useReducer(scanBlockReducer, initialScanBlockState);
  const docsRef = useRef<ScannedDocData[]>([]);
  const tqRef = useRef(new TaskQueue());
  const scanner = useScannerContext();
  const [scannerList, setScannerList] = useState<ScannerDevice[]>([]);
  const [searchText, setSearchText] = useState("");
  const [searchResults, setSearchResults] = useState<Patient[] | null>(null);

  // Keep docsRef in sync
  docsRef.current = state.docs;

  useEffect(() => {
    void probeScanner();
    void initScanResolution();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function probeScanner() {
    const devices = await printApi.listScannerDevices();
    for (const d of devices) {
      scanner.scannerProbed(d.deviceId);
    }
    setScannerList(devices);
    if (devices.length > 0) {
      dispatch({ type: "set-device", device: devices[0] });
    }
  }

  async function initScanResolution() {
    try {
      const resolution = await getConfig("scan-resolution");
      if (typeof resolution === "number" && resolution > 0) {
        dispatch({ type: "set-resolution", resolution });
      }
    } catch {
      // use default
    }
  }

  async function doSearch() {
    const text = searchText.trim();
    if (!text) return;
    const result = await searchPatient(text);
    if (result.length === 1) {
      handleSelectPatient(result[0]);
    } else {
      setSearchResults(result);
    }
    setSearchText("");
  }

  function handleSelectPatient(patient: Patient) {
    doSetPatient(patient, docsRef, dispatch, tqRef.current);
  }

  function handleSelectDevice(name: string) {
    const device = scannerList.find((d) => d.name === name);
    if (device) {
      dispatch({ type: "set-device", device });
    }
  }

  function handleScan() {
    doStartScan(
      state, docsRef, dispatch, tqRef.current,
      scanner.getScanner, scanner.releaseScanner,
    );
  }

  function handleRescan(data: ScannedDocData) {
    doReScan(
      data, state, docsRef, dispatch, tqRef.current,
      scanner.getScanner, scanner.releaseScanner,
    );
  }

  function handleDelete(data: ScannedDocData) {
    doDeleteDoc(data, docsRef, dispatch, tqRef.current);
  }

  function handleUpload() {
    doUpload(docsRef, dispatch, tqRef.current);
  }

  function handleClose() {
    function close() {
      doDeleteScannedImages(docsRef, dispatch, tqRef.current);
      remove();
    }
    if (hasUnUploaded(state.docs)) {
      if (confirm("アップロードされていないファイルがありますが、閉じますか？")) {
        close();
      }
    } else {
      close();
    }
  }

  const scannable = checkCanScan(state, scanner.isScannerAvailable);
  const kindKeys = Object.keys(kindChoices);

  return (
    <div className="m-2.5 p-2.5 border border-gray-400">
      <div className="flex flex-col gap-2">
        <div className="font-bold text-[1.2rem]">書類のスキャン</div>

        <div className="font-bold">患者選択</div>
        <div className="mx-2.5">
          <div className="flex items-center gap-2">
            <div className="text-sm">{makePatientText(state.patient)}</div>
            <form onSubmit={(e) => { e.preventDefault(); void doSearch(); }}>
              <div className="flex items-center gap-1">
                <AppInput
                  size="sm"
                  className="w-[10em]"
                  value={searchText}
                  onChange={(e) => setSearchText(e.target.value)}
                  placeholder="患者検索"
                />
                <AppButton size="xs" type="submit">検索</AppButton>
              </div>
            </form>
          </div>
        </div>

        <div className="font-bold">文書の種類</div>
        <div className="mx-2.5">
          <select
            className={selectCls}
            value={state.kindKey}
            onChange={(e) =>
              doSetKindKey(e.target.value, docsRef, dispatch, tqRef.current)
            }
          >
            {kindKeys.map((k) => (
              <option key={k} value={k}>{k}</option>
            ))}
          </select>
        </div>

        <div className="font-bold">スキャナー</div>
        <div className="mx-2.5">
          <div className="flex items-center gap-2">
            <div className="text-sm">{makeScannerText(state.scanDevice)}</div>
            {scannerList.length > 1 && (
              <select
                className={selectCls}
                value={state.scanDevice?.name ?? ""}
                onChange={(e) => handleSelectDevice(e.target.value)}
              >
                {scannerList.map((d) => (
                  <option key={d.deviceId} value={d.name}>{d.name}</option>
                ))}
              </select>
            )}
          </div>
        </div>

        <div className="flex items-center gap-2 my-1">
          <AppButton size="sm" onClick={handleScan} disabled={!scannable || state.isScanning}>
            スキャン開始
          </AppButton>
          {state.isScanning && <ScanProgress pct={state.scanPct} />}
        </div>

        <div className="font-bold">スキャン文書</div>
        <div className="mx-2.5">
          <div className="flex flex-col gap-1">
            {state.docs.map((doc) => (
              <ScannedDocItem
                key={doc.id}
                data={doc}
                canRescan={scannable}
                onRescan={handleRescan}
                onDelete={handleDelete}
              />
            ))}
          </div>
        </div>

        <div className="flex items-center gap-1 my-1">
          <AppButton
            size="sm"
            onClick={handleUpload}
            disabled={!hasUnUploaded(state.docs) || state.docs.length === 0}
          >
            アップロード
          </AppButton>
          <AppButton size="sm" variant="outline" onClick={handleClose}>
            閉じる
          </AppButton>
        </div>
      </div>

      {searchResults !== null && (
        <SearchPatientResultDialog
          isOpen={true}
          results={searchResults}
          onSelect={(patient) => {
            setSearchResults(null);
            handleSelectPatient(patient);
          }}
          onClose={() => setSearchResults(null)}
        />
      )}
    </div>
  );
}
