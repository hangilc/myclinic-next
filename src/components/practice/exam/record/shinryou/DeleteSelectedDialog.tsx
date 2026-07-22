"use client";

import { useEffect, useMemo, useState } from "react";
import { deleteShinryou } from "@/lib/api";
import type { VisitEx } from "@/lib/models/visit-ex";
import { cn } from "@/lib/utils";
import AppDialog from "@/components/ui-app/AppDialog";
import AppButton from "@/components/ui-app/AppButton";
import AppLink from "@/components/ui-app/AppLink";

interface DeleteSelectedDialogProps {
  isOpen: boolean;
  onClose: () => void;
  visit: VisitEx;
  onEnter?: (visitId: number) => Promise<void> | void;
}

export default function DeleteSelectedDialog({
  isOpen,
  onClose,
  visit,
  onEnter
}: DeleteSelectedDialogProps) {
  const [selected, setSelected] = useState<number[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const sortedShinryouList = useMemo(
    () => [...visit.shinryouList].sort((a, b) => a.shinryoucode - b.shinryoucode),
    [visit.shinryouList]
  );

  useEffect(() => {
    if (!isOpen) {
      return;
    }
    setSelected([]);
    setError(null);
    setIsSubmitting(false);
  }, [isOpen]);

  function doSelectAll(): void {
    setSelected(sortedShinryouList.map((s) => s.shinryouId));
  }

  function doUnselectAll(): void {
    setSelected([]);
  }

  async function doEnter() {
    setError(null);
    setIsSubmitting(true);
    try {
      await Promise.all(
        selected.map((shinryouId) => deleteShinryou(shinryouId))
      );
      await onEnter?.(visit.visitId);
      onClose();
    } catch (e) {
      const message = e instanceof Error ? e.message : "削除に失敗しました。";
      setError(message || "削除に失敗しました。");
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <AppDialog
      open={isOpen}
      onClose={onClose}
      title="診療行為選択削除"
      className="max-w-[560px]"
      footer={
        <>
          <AppLink
            className={cn(isSubmitting && "pointer-events-none text-gray-400")}
            onClick={doSelectAll}
          >
            全選択
          </AppLink>
          {selected.length > 0 ? (
            <AppLink
              className={cn(isSubmitting && "pointer-events-none text-gray-400")}
              onClick={doUnselectAll}
            >
              全解除
            </AppLink>
          ) : null}
          <AppButton
            size="sm"
            variant="primary"
            onClick={() => void doEnter()}
            disabled={isSubmitting || selected.length === 0}
            loading={isSubmitting}
          >
            入力
          </AppButton>
          <AppButton size="sm" variant="outline" onClick={onClose} disabled={isSubmitting}>
            キャンセル
          </AppButton>
        </>
      }
    >
      {error ? (
        <div className="mb-3">
          <div className="text-[#e53e3e] text-sm">{error}</div>
        </div>
      ) : null}

      <div className="w-64">
        <div className="flex flex-col gap-1">
          {sortedShinryouList.map((shinryou) => {
            const checked = selected.includes(shinryou.shinryouId);
            return (
              <div key={shinryou.shinryouId}>
                <div className="flex items-center gap-2">
                  <input
                    type="checkbox"
                    checked={checked}
                    onChange={(event) => {
                      const nextChecked = event.target.checked;
                      setSelected((prev) => {
                        if (nextChecked) {
                          return prev.includes(shinryou.shinryouId)
                            ? prev
                            : [...prev, shinryou.shinryouId];
                        }
                        return prev.filter((id) => id !== shinryou.shinryouId);
                      });
                    }}
                  />
                  <div className="text-sm">{shinryou.master.name}</div>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </AppDialog>
  );
}
