"use client";

import { useEffect, useState } from "react";
import { updateConductShinryou } from "@/lib/api";
import type { ConductShinryouEx } from "@/lib/models/conduct-shinryou-ex";
import AppDialog from "@/components/ui-app/AppDialog";
import AppButton from "@/components/ui-app/AppButton";
import AppTextarea from "@/components/ui-app/AppTextarea";

interface ShinryouMemoEditDialogProps {
  isOpen: boolean;
  onClose: () => void;
  shinryou: ConductShinryouEx;
  onUpdated: () => void;
}

export default function ShinryouMemoEditDialog({
  isOpen,
  onClose,
  shinryou,
  onUpdated,
}: ShinryouMemoEditDialogProps) {
  const [memo, setMemo] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    if (isOpen) {
      setMemo(shinryou.memo ? JSON.stringify(shinryou.memo) : "");
      setIsSubmitting(false);
    }
  }, [isOpen, shinryou]);

  async function doEnter() {
    setIsSubmitting(true);
    try {
      const parsed = JSON.parse(memo || "{}");
      if (typeof parsed !== "object" || parsed === null || Array.isArray(parsed)) {
        throw new Error("メモはJSONオブジェクトである必要があります。");
      }
      const { master, memo: _omit, ...rest } = shinryou;
      void master;
      void _omit;
      await updateConductShinryou({ ...rest, memo: parsed });
      onUpdated();
      onClose();
    } catch (ex) {
      const message = ex instanceof Error ? ex.message : String(ex);
      window.alert(message);
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <AppDialog
      open={isOpen}
      onClose={onClose}
      dismissible={false}
      title="処置診療行為メモの編集"
      className="max-w-[480px]"
      footer={
        <>
          <AppButton size="sm" variant="primary" onClick={() => void doEnter()} disabled={isSubmitting} loading={isSubmitting}>
            入力
          </AppButton>
          <AppButton size="sm" variant="outline" onClick={onClose} disabled={isSubmitting}>
            キャンセル
          </AppButton>
        </>
      }
    >
      <AppTextarea
        value={memo}
        onChange={(e) => setMemo(e.target.value)}
        className="h-[6em] resize-y"
      />
    </AppDialog>
  );
}
