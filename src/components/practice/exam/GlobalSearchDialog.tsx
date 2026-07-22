"use client";

import { useEffect, useRef, useState } from "react";
import type { Text as ModelText } from "@/lib/models/text";
import type { Visit } from "@/lib/models/visit";
import type { Patient } from "@/lib/models/patient";
import {
  searchTextGlobally,
  countSearchTextGlobally,
} from "@/lib/api";
import { skipHikitsugi } from "@/components/practice/exam/record/text/hikitsugi";
import { cn } from "@/lib/utils";
import AppDialog from "@/components/ui-app/AppDialog";
import AppButton from "@/components/ui-app/AppButton";
import AppInput from "@/components/ui-app/AppInput";
import AppLink from "@/components/ui-app/AppLink";

const N_PER_PAGE = 10;

interface GlobalSearchDialogProps {
  isOpen: boolean;
  onClose: () => void;
}

function formatDate(value: string): string {
  const date = new Date(value);
  return new Intl.DateTimeFormat("ja-JP-u-ca-japanese", {
    era: "short",
    year: "numeric",
    month: "numeric",
    day: "numeric",
    weekday: "short",
    timeZone: "Asia/Tokyo",
  }).format(date);
}

export default function GlobalSearchDialog({
  isOpen,
  onClose,
}: GlobalSearchDialogProps) {
  const [searchText, setSearchText] = useState("");
  const [activeText, setActiveText] = useState("");
  const [results, setResults] = useState<[ModelText, Visit, Patient][]>([]);
  const [page, setPage] = useState(0);
  const [totalPages, setTotalPages] = useState(0);
  const [doSkipHikitsugi, setDoSkipHikitsugi] = useState(true);
  const [loading, setLoading] = useState(false);
  const [pageOffsets, setPageOffsets] = useState<number[]>([]);
  const [eofMet, setEofMet] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const resultRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (isOpen) {
      setSearchText("");
      setActiveText("");
      setResults([]);
      setPage(0);
      setTotalPages(0);
      setPageOffsets([]);
      setEofMet(false);
      setTimeout(() => inputRef.current?.focus(), 100);
    }
  }, [isOpen]);

  async function doSearch() {
    const t = searchText.trim();
    if (t === "") return;
    setActiveText(t);
    setPage(0);
    setPageOffsets([]);
    setEofMet(false);
    if (doSkipHikitsugi) {
      await loadSkipPage(t, 0, [], false);
    } else {
      const count = await countSearchTextGlobally(t);
      const pages = count > 0 ? Math.ceil(count / N_PER_PAGE) : 0;
      setTotalPages(pages);
      await loadSimplePage(t, 0);
    }
  }

  async function loadSimplePage(text: string, p: number) {
    setLoading(true);
    const data = await searchTextGlobally(text, N_PER_PAGE, N_PER_PAGE * p);
    setResults(data);
    setPage(p);
    setLoading(false);
    resultRef.current?.scrollTo(0, 0);
  }

  async function loadSkipPage(
    text: string,
    p: number,
    currentOffsets: number[],
    currentEof: boolean,
  ) {
    setLoading(true);
    let offset: number;
    if (p === 0) {
      offset = 0;
    } else {
      offset = currentOffsets[p - 1];
    }

    const acc: [ModelText, Visit, Patient][] = [];
    let iter = 0;
    let hitEof = currentEof;

    while (acc.length < N_PER_PAGE) {
      const batch = await searchTextGlobally(text, N_PER_PAGE, offset);
      const eof = batch.length < N_PER_PAGE;
      for (const [t, v, pat] of batch) {
        offset += 1;
        const c = skipHikitsugi(t.content).trim();
        if (c.indexOf(text) >= 0) {
          acc.push([{ ...t, content: c }, v, pat]);
          if (acc.length === N_PER_PAGE) {
            const newOffsets = [...currentOffsets];
            if (p === newOffsets.length) {
              newOffsets.push(offset);
            }
            setPageOffsets(newOffsets);
            setResults(acc);
            setPage(p);
            setLoading(false);
            resultRef.current?.scrollTo(0, 0);
            return;
          }
        }
      }
      if (eof) {
        hitEof = true;
        break;
      }
      if (++iter > 6000) break;
    }

    setEofMet(hitEof);
    setResults(acc);
    setPage(p);
    setLoading(false);
    resultRef.current?.scrollTo(0, 0);
  }

  function skipHasPrev() {
    return page >= 1;
  }

  function skipHasNext() {
    if (eofMet) {
      return page < pageOffsets.length - 1;
    }
    return true;
  }

  function handlePrev() {
    if (doSkipHikitsugi) {
      if (!skipHasPrev()) return;
      void loadSkipPage(activeText, page - 1, pageOffsets, eofMet);
    } else {
      if (page <= 0) return;
      void loadSimplePage(activeText, page - 1);
    }
  }

  function handleNext() {
    if (doSkipHikitsugi) {
      if (!skipHasNext()) return;
      void loadSkipPage(activeText, page + 1, pageOffsets, eofMet);
    } else {
      if (page >= totalPages - 1) return;
      void loadSimplePage(activeText, page + 1);
    }
  }

  const canPrev = doSkipHikitsugi ? skipHasPrev() : page > 0;
  const canNext = doSkipHikitsugi
    ? skipHasNext()
    : page < totalPages - 1;

  function highlightText(content: string, text: string): React.ReactNode[] {
    if (!text) return [content];
    const parts = content.split(text);
    const result: React.ReactNode[] = [];
    parts.forEach((part, i) => {
      if (i > 0) {
        result.push(
          <span key={`h${i}`} className="text-[red] font-bold">
            {text}
          </span>
        );
      }
      result.push(part);
    });
    return result;
  }

  return (
    <AppDialog
      open={isOpen}
      onClose={onClose}
      title="全文検索"
      className="max-w-[480px]"
      footer={
        <AppButton size="sm" variant="outline" onClick={onClose}>
          閉じる
        </AppButton>
      }
    >
      <form
        onSubmit={(e) => {
          e.preventDefault();
          void doSearch();
        }}
      >
        <div className="flex items-center gap-2 mb-2">
          <AppInput
            ref={inputRef}
            size="sm"
            value={searchText}
            onChange={(e) => setSearchText(e.target.value)}
            placeholder="検索文字列"
          />
          <AppButton size="sm" type="submit" disabled={loading}>
            検索
          </AppButton>
        </div>
        <div className="flex items-center gap-1 mb-2">
          <input
            type="checkbox"
            checked={doSkipHikitsugi}
            onChange={(e) => {
              setDoSkipHikitsugi(e.target.checked);
              setResults([]);
              setActiveText("");
              setPage(0);
              setTotalPages(0);
              setPageOffsets([]);
              setEofMet(false);
            }}
          />
          <div className="text-sm">引継ぎ除外</div>
        </div>
      </form>
      {activeText && (
        <div className="flex items-center gap-2 mb-2 text-sm">
          <AppLink
            onClick={handlePrev}
            className={cn(canPrev ? "" : "text-gray-400 cursor-default")}
          >
            前へ
          </AppLink>
          <div>{page + 1}</div>
          <AppLink
            onClick={handleNext}
            className={cn(canNext ? "" : "text-gray-400 cursor-default")}
          >
            次へ
          </AppLink>
        </div>
      )}
      <div
        ref={resultRef}
        className="max-h-[500px] overflow-y-auto border border-gray-300 p-2"
      >
        {results.length === 0 && activeText && !loading ? (
          <div className="text-sm text-gray-500">該当なし</div>
        ) : (
          <div className="flex flex-col gap-2">
            {results.map(([text, visit, patient]) => (
              <div
                key={text.textId}
                className="border border-gray-300 rounded-sm p-2 text-[13px]"
              >
                <div className="mb-1">
                  <span className="font-bold text-[green]">
                    [{patient.patientId}] {patient.lastName}{patient.firstName}
                  </span>
                  {" "}
                  <span className="text-sm">
                    {formatDate(visit.visitedAt)}
                  </span>
                </div>
                <div className="text-sm whitespace-pre-wrap">
                  {highlightText(text.content, activeText)}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </AppDialog>
  );
}
