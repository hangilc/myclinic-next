"use client";

import { useEffect, useState } from "react";
import { printApi, type ScannerDevice } from "@/lib/drawer/print-api";
import AppButton from "@/components/ui-app/AppButton";
import AppLink from "@/components/ui-app/AppLink";

export default function Scan() {
  const [scanners, setScanners] = useState<ScannerDevice[]>([]);
  const [scanner, setScanner] = useState<string>("");
  const [scanning, setScanning] = useState(false);
  const [progress, setProgress] = useState("");
  const [scannedFiles, setScannedFiles] = useState<string[]>([]);

  useEffect(() => {
    init();
  }, []);

  async function init() {
    const devices = await printApi.listScannerDevices();
    setScanners(devices);
    if (devices.length > 0) {
      setScanner(devices[0].name);
    }
  }

  function findDevice(name: string): ScannerDevice | undefined {
    return scanners.find((s) => s.name === name);
  }

  async function doScan() {
    const device = findDevice(scanner);
    if (!device) return;
    setScanning(true);
    setProgress("");
    try {
      const file = await printApi.scan(device.deviceId, (loaded, total) => {
        const pct = Math.round((loaded / total) * 100);
        setProgress(`${pct}%`);
      });
      setScannedFiles((prev) => [...prev, file]);
    } catch (ex: unknown) {
      alert(String(ex));
    } finally {
      setScanning(false);
    }
  }

  function doView(file: string) {
    const url = printApi.scannedFileUrl(file);
    window.open(url, "_blank");
  }

  async function doDownload(file: string) {
    const url = printApi.scannedFileUrl(file);
    const resp = await fetch(url);
    const blob = await resp.blob();
    const blobUrl = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = blobUrl;
    a.download = file;
    a.click();
    URL.revokeObjectURL(blobUrl);
  }

  async function doDelete(file: string) {
    if (!confirm(`このスキャン画像を削除しますか？ ${file}`)) return;
    try {
      await printApi.deleteScannedFile(file);
      setScannedFiles((prev) => prev.filter((f) => f !== file));
    } catch (ex: unknown) {
      alert(String(ex));
    }
  }

  return (
    <div>
      <div className="flex flex-col gap-3">
        <div className="flex items-center gap-2">
          <select
            className="h-8 max-w-[300px] border border-gray-500 rounded-md px-2 text-sm bg-white"
            value={scanner}
            onChange={(e) => setScanner(e.target.value)}
          >
            {scanners.map((device) => (
              <option key={device.deviceId} value={device.name}>
                {device.name}
              </option>
            ))}
          </select>
          <AppButton size="sm" variant="outline" onClick={() => void init()}>
            更新
          </AppButton>
        </div>

        <div>
          <AppButton size="sm" onClick={() => void doScan()} disabled={scanning || !scanner}>
            スキャン
          </AppButton>
        </div>

        {scanning && <div className="text-sm">Progress: {progress}</div>}

        {scannedFiles.length > 0 && (
          <div className="flex flex-col gap-1">
            {scannedFiles.map((file) => (
              <div key={file} className="flex items-center gap-3">
                <div className="text-sm">{file}</div>
                <AppLink
                  className="text-xs"
                  href="#"
                  onClick={(e) => {
                    e.preventDefault();
                    doView(file);
                  }}
                >
                  表示
                </AppLink>
                <AppLink
                  className="text-xs"
                  href="#"
                  onClick={(e) => {
                    e.preventDefault();
                    void doDownload(file);
                  }}
                >
                  ダウンロード
                </AppLink>
                <AppLink
                  className="text-xs text-[#e53e3e]"
                  href="#"
                  onClick={(e) => {
                    e.preventDefault();
                    void doDelete(file);
                  }}
                >
                  削除
                </AppLink>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
