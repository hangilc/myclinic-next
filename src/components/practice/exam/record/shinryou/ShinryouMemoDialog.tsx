"use client";

import { useEffect, useState } from "react";
import AppDialog from "@/components/ui-app/AppDialog";
import AppButton from "@/components/ui-app/AppButton";
import AppTextarea from "@/components/ui-app/AppTextarea";

const defaultMemo: Record<string, unknown> = {
  comments: [
    {
      code: 10,
      text: ""
    }
  ]
};

interface ShinryouMemoDialogProps {
  isOpen: boolean;
  onClose: () => void;
  memo: Record<string, unknown> | undefined;
  onEnter: (memo: Record<string, unknown> | undefined) => void;
}

export default function ShinryouMemoDialog({ isOpen, onClose, memo, onEnter }: ShinryouMemoDialogProps) {
  const [text, setText] = useState("");

  useEffect(() => {
    if (isOpen) {
      setText(JSON.stringify(memo ?? defaultMemo, null, 2));
    }
  }, [isOpen, memo]);

  function doEnter() {
    const trimmed = text.trim();
    if (trimmed === "") {
      onEnter(undefined);
      onClose();
      return;
    }
    try {
      const parsed = JSON.parse(trimmed);
      onEnter(parsed);
      onClose();
    } catch {
      alert("Invalid JSON");
    }
  }

  return (
    <AppDialog
      open={isOpen}
      onClose={onClose}
      title="診療行為メモ編集"
      className="max-w-[400px]"
      footer={
        <>
          <AppButton size="sm" variant="primary" onClick={doEnter}>
            入力
          </AppButton>
          <AppButton size="sm" variant="outline" onClick={onClose}>
            キャンセル
          </AppButton>
        </>
      }
    >
      <AppTextarea
        value={text}
        onChange={(e) => setText(e.target.value)}
        className="w-[20em] h-[20em] text-[14px]"
      />
    </AppDialog>
  );
}
