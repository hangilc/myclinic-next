"use client";

import type { ScannedDocData } from "./scan-state";
import { getUploadFileName, getScannedImageUrl } from "./scan-state";
import AppLink from "@/components/ui-app/AppLink";

interface ScannedDocItemProps {
  data: ScannedDocData;
  canRescan: boolean;
  onRescan: (data: ScannedDocData) => void;
  onDelete: (data: ScannedDocData) => void;
}

export default function ScannedDocItem({
  data,
  canRescan,
  onRescan,
  onDelete,
}: ScannedDocItemProps) {
  function doView() {
    window.open(getScannedImageUrl(data), "_blank");
  }

  return (
    <div className="flex items-center gap-1">
      {data.uploadStatus === "success" && (
        <svg
          xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24"
          stroke="green" strokeWidth="2" width="18" height="18"
          style={{ position: "relative", top: "3px", flexShrink: 0 }}
        >
          <path strokeLinecap="round" strokeLinejoin="round"
            d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
        </svg>
      )}
      {data.uploadStatus === "failure" && (
        <svg
          xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24"
          stroke="red" strokeWidth="2" width="18" height="18"
          style={{ position: "relative", top: "3px", flexShrink: 0 }}
        >
          <path strokeLinecap="round" strokeLinejoin="round"
            d="M10 14l2-2m0 0l2-2m-2 2l-2-2m2 2l2 2m7-2a9 9 0 11-18 0 9 9 0 0118 0z" />
        </svg>
      )}
      <span className="text-sm">{getUploadFileName(data)}</span>
      <AppLink className="text-sm ml-1" href="#" onClick={(e) => { e.preventDefault(); doView(); }}>
        表示
      </AppLink>
      {canRescan && (
        <>
          <span className="text-sm">|</span>
          <AppLink className="text-sm" href="#" onClick={(e) => { e.preventDefault(); onRescan(data); }}>
            再スキャン
          </AppLink>
        </>
      )}
      <span className="text-sm">|</span>
      <AppLink className="text-sm" href="#" onClick={(e) => { e.preventDefault(); onDelete(data); }}>
        削除
      </AppLink>
    </div>
  );
}
