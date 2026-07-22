"use client";

import AppButton from "@/components/ui-app/AppButton";

interface TopBlockProps {
  onNewScan: () => void;
  onSavedImages: () => void;
}

export default function TopBlock({ onNewScan, onSavedImages }: TopBlockProps) {
  return (
    <div className="flex items-center mb-2.5 gap-1">
      <div className="text-[1.5rem] mr-10">スキャン</div>
      <AppButton size="sm" onClick={onNewScan}>新規スキャン</AppButton>
      <AppButton size="sm" onClick={onSavedImages}>保存画像</AppButton>
    </div>
  );
}
