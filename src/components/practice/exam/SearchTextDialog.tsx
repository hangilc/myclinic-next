"use client";

import { useEffect, useRef, useState } from "react";
import type { Text as ModelText } from "@/lib/models/text";
import type { Visit } from "@/lib/models/visit";
import type { Patient } from "@/lib/models/patient";
import {
  searchTextForPatient,
  countSearchTextForPatient,
} from "@/lib/api";
import { skipHikitsugi } from "@/components/practice/exam/record/text/hikitsugi";
import { cn } from "@/lib/utils";
import AppDialog from "@/components/ui-app/AppDialog";
import AppButton from "@/components/ui-app/AppButton";
import AppInput from "@/components/ui-app/AppInput";
import AppLink from "@/components/ui-app/AppLink";

const N_PER_PAGE = 10;

interface SearchTextDialogProps {
  isOpen: boolean;
  onClose: () => void;
  patient: Patient;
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

export default function SearchTextDialog({
  isOpen,
  onClose,
  patient,
}: SearchTextDialogProps) {
  const [searchText, setSearchText] = useState("");
  const [activeText, setActiveText] = useState("");
  const [results, setResults] = useState<[ModelText, Visit][]>([]);
  const [page, setPage] = useState(0);
  const [totalPages, setTotalPages] = useState(0);
  const [doSkipHikitsugi, setDoSkipHikitsugi] = useState(true);
  const [loading, setLoading] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const resultRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (isOpen) {
      setSearchText("");
      setActiveText("");
      setResults([]);
      setPage(0);
      setTotalPages(0);
      setTimeout(() => inputRef.current?.focus(), 100);
    }
  }, [isOpen]);

  async function doSearch() {
    const t = searchText.trim();
    if (t === "") return;
    setActiveText(t);
    setPage(0);
    if (doSkipHikitsugi) {
      await loadSkipPage(t, 0);
    } else {
      const count = await countSearchTextForPatient(t, patient.patientId);
      const pages = count > 0 ? Math.ceil(count / N_PER_PAGE) : 0;
      setTotalPages(pages);
      await loadSimplePage(t, 0);
    }
  }

  async function loadSimplePage(text: string, p: number) {
    setLoading(true);
    const data = await searchTextForPatient(
      text,
      patient.patientId,
      N_PER_PAGE,
      N_PER_PAGE * p,
    );
    setResults(data);
    setPage(p);
    setLoading(false);
    resultRef.current?.scrollTo(0, 0);
  }

  async function loadSkipPage(text: string, p: number) {
    setLoading(true);
    // For skip mode, fetch more and filter client-side
    let acc: [ModelText, Visit][] = [];
    let offset = 0;
    let iter = 0;
    const skip = p * N_PER_PAGE;
    let skipped = 0;

    while (acc.length < N_PER_PAGE + 1) {
      const batch = await searchTextForPatient(
        text,
        patient.patientId,
        N_PER_PAGE * 3,
        offset,
      );
      if (batch.length === 0) break;
      for (const [t, v] of batch) {
        const c = skipHikitsugi(t.content).trim();
        if (c.indexOf(text) >= 0) {
          if (skipped < skip) {
            skipped++;
          } else {
            acc.push([{ ...t, content: c }, v]);
            if (acc.length > N_PER_PAGE) break;
          }
        }
      }
      offset += batch.length;
      if (batch.length < N_PER_PAGE * 3) break;
      if (++iter > 60) break;
    }

    const hasMore = acc.length > N_PER_PAGE;
    setResults(acc.slice(0, N_PER_PAGE));
    setTotalPages(hasMore ? p + 2 : p + 1);
    setPage(p);
    setLoading(false);
    resultRef.current?.scrollTo(0, 0);
  }

  function handlePrev() {
    if (page <= 0) return;
    const p = page - 1;
    if (doSkipHikitsugi) {
      void loadSkipPage(activeText, p);
    } else {
      void loadSimplePage(activeText, p);
    }
  }

  function handleNext() {
    if (page >= totalPages - 1) return;
    const p = page + 1;
    if (doSkipHikitsugi) {
      void loadSkipPage(activeText, p);
    } else {
      void loadSimplePage(activeText, p);
    }
  }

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
      title="文章検索"
      className="max-w-[480px]"
      footer={
        <AppButton size="sm" variant="outline" onClick={onClose}>
          閉じる
        </AppButton>
      }
    >
      <div className="text-sm mb-2">
        ({patient.patientId}) {patient.lastName}{patient.firstName}
      </div>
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
            }}
          />
          <div className="text-sm">引継ぎ除外</div>
        </div>
      </form>
      {activeText && (
        <div className="flex items-center gap-2 mb-2 text-sm">
          <AppLink
            onClick={handlePrev}
            className={cn(page > 0 ? "" : "text-gray-400 cursor-default")}
          >
            前へ
          </AppLink>
          <div>{page + 1}</div>
          <AppLink
            onClick={handleNext}
            className={cn(page < totalPages - 1 ? "" : "text-gray-400 cursor-default")}
          >
            次へ
          </AppLink>
        </div>
      )}
      <div
        ref={resultRef}
        className="max-h-[30em] overflow-y-auto border border-gray-300 p-2"
      >
        {results.length === 0 && activeText && !loading ? (
          <div className="text-sm text-gray-500">該当なし</div>
        ) : (
          <div className="flex flex-col gap-2">
            {results.map(([text, visit]) => (
              <div
                key={text.textId}
                className="border border-gray-300 rounded-sm p-2"
              >
                <div className="text-sm font-bold text-[green] mb-1">
                  {formatDate(visit.visitedAt)}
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
