"use client";

import { useEffect, useMemo, useState } from "react";
import { apiGet, batchEnterShinryou } from "@/lib/api";
import type { ShinryouEx } from "@/lib/models/shinryou-ex";
import type { Visit } from "@/lib/models/visit";
import { cn } from "@/lib/utils";
import AppDialog from "@/components/ui-app/AppDialog";
import AppButton from "@/components/ui-app/AppButton";
import AppLink from "@/components/ui-app/AppLink";

interface CopyItem {
  shinryouId: number;
  name: string;
  resolvedShinryoucode: number;
}

interface CopySelectedDialogProps {
  isOpen: boolean;
  onClose: () => void;
  targetVisitId: number;
  shinryouList: ShinryouEx[];
  onEnter?: (visitId: number) => Promise<void> | void;
}

export default function CopySelectedDialog({
  isOpen,
  onClose,
  targetVisitId,
  shinryouList,
  onEnter,
}: CopySelectedDialogProps) {
  const [items, setItems] = useState<CopyItem[]>([]);
  const [selectedIds, setSelectedIds] = useState<number[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const selectedCodes = useMemo(() => {
    return items
      .filter((item) => selectedIds.includes(item.shinryouId))
      .map((item) => item.resolvedShinryoucode)
      .filter((code) => code > 0);
  }, [items, selectedIds]);

  useEffect(() => {
    if (!isOpen) {
      return;
    }

    let cancelled = false;
    setError(null);
    setIsSubmitting(false);
    setSelectedIds([]);
    setIsLoading(true);

    void apiGet<Visit>("get-visit", { "visit-id": targetVisitId })
      .then(async (targetVisit) => {
        const at = targetVisit.visitedAt.slice(0, 10);
        const resolved = await Promise.all(
          shinryouList.map(async (s) => {
            const code =
              (await apiGet<number | null>("resolve-shinryoucode", {
                shinryoucode: s.shinryoucode,
                at,
              })) ?? 0;
            return {
              shinryouId: s.shinryouId,
              name: s.master.name,
              resolvedShinryoucode: code,
            } satisfies CopyItem;
          })
        );
        if (!cancelled) {
          setItems(resolved);
        }
      })
      .catch((e) => {
        if (cancelled) {
          return;
        }
        setItems([]);
        setError(e instanceof Error ? e.message : "コピー候補の取得に失敗しました。");
      })
      .finally(() => {
        if (!cancelled) {
          setIsLoading(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [isOpen, targetVisitId, shinryouList]);

  function doSelectAll(): void {
    setSelectedIds(
      items.filter((item) => item.resolvedShinryoucode > 0).map((item) => item.shinryouId)
    );
  }

  function doUnselectAll(): void {
    setSelectedIds([]);
  }

  async function doEnter() {
    setError(null);
    setIsSubmitting(true);
    try {
      if (selectedCodes.length > 0) {
        await batchEnterShinryou(selectedCodes, { "visit-id": targetVisitId });
      }
      await onEnter?.(targetVisitId);
      onClose();
    } catch (e) {
      setError(e instanceof Error ? e.message : "コピーに失敗しました。");
    } finally {
      setIsSubmitting(false);
    }
  }

  const linkDisabled = isLoading || isSubmitting;

  return (
    <AppDialog
      open={isOpen}
      onClose={onClose}
      title="診療行為選択コピー"
      className="max-w-[560px]"
      footer={
        <>
          <AppLink
            className={cn(linkDisabled && "pointer-events-none text-gray-400")}
            onClick={doSelectAll}
          >
            全選択
          </AppLink>
          {selectedIds.length > 0 ? (
            <AppLink
              className={cn(linkDisabled && "pointer-events-none text-gray-400")}
              onClick={doUnselectAll}
            >
              全解除
            </AppLink>
          ) : null}
          <AppButton
            size="sm"
            variant="primary"
            onClick={() => void doEnter()}
            disabled={isLoading || isSubmitting || selectedCodes.length === 0}
            loading={isSubmitting}
          >
            入力
          </AppButton>
          <AppButton
            size="sm"
            variant="outline"
            onClick={onClose}
            disabled={isSubmitting}
          >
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
      {isLoading ? (
        <div className="text-sm">読込中...</div>
      ) : (
        <div className="w-64">
          <div className="flex flex-col gap-1">
            {items.map((item) => {
              const checked = selectedIds.includes(item.shinryouId);
              const disabled = item.resolvedShinryoucode === 0;
              return (
                <div key={item.shinryouId}>
                  <div className="flex items-center gap-2">
                    <input
                      type="checkbox"
                      checked={checked}
                      disabled={disabled || isSubmitting}
                      onChange={(event) => {
                        const nextChecked = event.target.checked;
                        setSelectedIds((prev) => {
                          if (nextChecked) {
                            return prev.includes(item.shinryouId)
                              ? prev
                              : [...prev, item.shinryouId];
                          }
                          return prev.filter((id) => id !== item.shinryouId);
                        });
                      }}
                    />
                    <div className={cn("text-sm", disabled && "text-gray-500")}>
                      {item.name}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </AppDialog>
  );
}
