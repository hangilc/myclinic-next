"use client";

import { useMemo, useState } from "react";
import { DateWrapper } from "@/lib/date-wrapper";
import type { OnshiFaceConfirmed } from "@/lib/onshi/onshi-face";
import AppDialog from "@/components/ui-app/AppDialog";
import AppButton from "@/components/ui-app/AppButton";

interface FaceListDialogProps {
  isOpen: boolean;
  list: OnshiFaceConfirmed[];
  onClose: () => void;
  onSelect?: (item: OnshiFaceConfirmed) => void;
}

const PAGE_SIZE = 15;

function renderCreatedAt(onshiDateTime: string): string {
  try {
    return DateWrapper.from(onshiDateTime).render(
      (d) =>
        `${d.gengou}${d.nen}年${d.month}月${d.day}日 ${d.getHours()}時${d.getMinutes()}分`,
    );
  } catch {
    return onshiDateTime;
  }
}

export default function FaceListDialog({
  isOpen,
  list,
  onClose,
  onSelect,
}: FaceListDialogProps) {
  const sorted = useMemo(
    () => [...list].sort((a, b) => b.createdAt.localeCompare(a.createdAt)),
    [list],
  );
  const [page, setPage] = useState(0);
  const pageCount = Math.max(1, Math.ceil(sorted.length / PAGE_SIZE));
  const current = Math.min(page, pageCount - 1);
  const items = sorted.slice(current * PAGE_SIZE, (current + 1) * PAGE_SIZE);

  return (
    <AppDialog
      open={isOpen}
      onClose={onClose}
      title="顔認証一覧"
      className="max-w-[360px]"
    >
      {sorted.length === 0 ? (
        <div>（確認済の顔認証なし）</div>
      ) : (
        <>
          {pageCount > 1 && (
            <div className="flex justify-between items-center mb-3">
              <AppButton
                size="xs"
                variant="outline"
                disabled={current === 0}
                onClick={() => setPage(current - 1)}
              >
                前へ
              </AppButton>
              <div className="text-sm">
                {current + 1} / {pageCount}
              </div>
              <AppButton
                size="xs"
                variant="outline"
                disabled={current >= pageCount - 1}
                onClick={() => setPage(current + 1)}
              >
                次へ
              </AppButton>
            </div>
          )}
          <div className="flex flex-col gap-1">
            {items.map((c) => (
              <div
                key={c.fileName}
                className={`flex justify-between gap-3 px-2 py-1 ${
                  onSelect ? "cursor-pointer hover:bg-gray-100" : "cursor-default"
                }`}
                onClick={() => onSelect?.(c)}
              >
                <div>{c.name}</div>
                <div>{renderCreatedAt(c.createdAt)}</div>
              </div>
            ))}
          </div>
        </>
      )}
    </AppDialog>
  );
}
