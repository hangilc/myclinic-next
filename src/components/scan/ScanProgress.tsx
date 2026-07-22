"use client";

export default function ScanProgress({ pct }: { pct: number }) {
  return (
    <span className="text-sm ml-2">
      スキャン中... {Math.round(pct)}%
    </span>
  );
}
