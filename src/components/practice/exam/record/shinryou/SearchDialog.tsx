"use client";

import { FormEvent, useEffect, useMemo, useRef, useState } from "react";
import { apiGet, batchEnterShinryou } from "@/lib/api";
import type { ShinryouMaster } from "@/lib/models/shinryou-master";
import type { VisitEx } from "@/lib/models/visit-ex";
import { cn } from "@/lib/utils";
import AppDialog from "@/components/ui-app/AppDialog";
import AppButton from "@/components/ui-app/AppButton";
import AppInput from "@/components/ui-app/AppInput";

interface SearchDialogProps {
  isOpen: boolean;
  onClose: () => void;
  visit: VisitEx;
  onEnter?: (visitId: number) => Promise<void> | void;
}

export default function SearchDialog({ isOpen, onClose, visit, onEnter }: SearchDialogProps) {
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [searchText, setSearchText] = useState("");
  const [result, setResult] = useState<ShinryouMaster[]>([]);
  const [selected, setSelected] = useState<ShinryouMaster | undefined>(undefined);
  const [error, setError] = useState<string | null>(null);
  const [isSearching, setIsSearching] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const listRef = useRef<HTMLDivElement>(null);

  const selectedName = useMemo(() => selected?.name ?? "（未選択）", [selected]);

  useEffect(() => {
    if (!isOpen) {
      return;
    }
    setSearchText("");
    setResult([]);
    setSelected(undefined);
    setError(null);
    setIsSearching(false);
    setIsSubmitting(false);
    setTimeout(() => inputRef.current?.focus(), 100);
  }, [isOpen]);

  useEffect(() => {
    if (!selected) {
      return;
    }
    const index = result.findIndex(
      (m) => m.shinryoucode === selected.shinryoucode
    );
    if (index === -1) {
      return;
    }
    const el = listRef.current?.children[index] as HTMLElement | undefined;
    el?.scrollIntoView({ block: "nearest" });
  }, [selected, result]);

  function moveSelection(delta: number) {
    if (result.length === 0) {
      return;
    }
    const currentIndex = result.findIndex(
      (m) => m.shinryoucode === selected?.shinryoucode
    );
    let nextIndex: number;
    if (currentIndex === -1) {
      nextIndex = delta > 0 ? 0 : result.length - 1;
    } else {
      nextIndex = Math.min(result.length - 1, Math.max(0, currentIndex + delta));
    }
    setSelected(result[nextIndex]);
  }

  async function doSearch(event?: FormEvent) {
    event?.preventDefault();
    const text = searchText.trim();
    if (text === "") {
      setResult([]);
      return;
    }

    setError(null);
    setIsSearching(true);
    try {
      const rows = await apiGet<ShinryouMaster[]>("search-shinryou-master", {
        text,
        at: visit.visitedAt
      });
      setResult(Array.isArray(rows) ? rows : []);
      setSelected(undefined);
    } catch (e) {
      const message = e instanceof Error ? e.message : "検索に失敗しました。";
      setError(message || "検索に失敗しました。");
    } finally {
      setIsSearching(false);
    }
  }

  async function doEnter() {
    if (!selected) {
      return;
    }

    if (selected.name === "療養費同意書交付料") {
      alert(
        "療養費同意書交付料は、前回交付日が、１月１０日（１５日以前）の場合、６月１日以降、１月１６日の場合、７月１日以降算定可能です。"
      );
    }

    setError(null);
    setIsSubmitting(true);
    try {
      await batchEnterShinryou([selected.shinryoucode], { "visit-id": visit.visitId });
      await onEnter?.(visit.visitId);
      onClose();
    } catch (e) {
      const message = e instanceof Error ? e.message : "入力に失敗しました。";
      setError(message || "入力に失敗しました。");
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <AppDialog
      open={isOpen}
      onClose={onClose}
      title="診療行為検索入力"
      className="max-w-[420px]"
      onKeyDown={(event) => {
        if (event.key === "ArrowDown") {
          event.preventDefault();
          moveSelection(1);
        } else if (event.key === "ArrowUp") {
          event.preventDefault();
          moveSelection(-1);
        }
      }}
      footer={
        <>
          <AppButton
            size="sm"
            variant="primary"
            onClick={() => void doEnter()}
            disabled={!selected || isSubmitting}
            loading={isSubmitting}
          >
            入力
          </AppButton>
          <AppButton size="sm" variant="outline" onClick={onClose} disabled={isSubmitting}>
            閉じる
          </AppButton>
        </>
      }
    >
      {error ? (
        <div className="mb-3">
          <div className="text-[#e53e3e] text-sm">{error}</div>
        </div>
      ) : null}

      <div className="mb-3">
        <div className="text-sm">{selectedName}</div>
      </div>

      <div>
        <form onSubmit={(event) => void doSearch(event)}>
          <div className="flex items-center gap-2">
            <AppInput
              ref={inputRef}
              value={searchText}
              onChange={(event) => setSearchText(event.target.value)}
              size="sm"
            />
            <AppButton type="submit" size="sm" loading={isSearching} disabled={isSearching}>
              検索
            </AppButton>
          </div>
        </form>
      </div>

      <div className="mt-3 max-h-[200px] overflow-y-auto border rounded-sm">
        <div ref={listRef} className="flex flex-col">
          {result.map((m, idx) => (
            <div
              key={m.shinryoucode}
              className={cn(
                "px-2 py-1 cursor-pointer select-none hover:bg-gray-200",
                selected?.shinryoucode === m.shinryoucode
                  ? "bg-gray-200"
                  : idx % 2 === 0
                    ? "bg-transparent"
                    : "bg-[#f0fff4]"
              )}
              onClick={() => setSelected(m)}
            >
              <div className="text-sm">{m.name}</div>
            </div>
          ))}
        </div>
      </div>
    </AppDialog>
  );
}
