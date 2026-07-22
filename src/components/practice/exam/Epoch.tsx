"use client";

import { useCallback, useEffect, useState } from "react";
import { searchTextForPatient } from "@/lib/api";
import { DateWrapper } from "@/lib/date-wrapper";
import type { Visit } from "@/lib/models/visit";
import { useExamState } from "./exam-state";
import AppLink from "@/components/ui-app/AppLink";
import AppTextarea from "@/components/ui-app/AppTextarea";

interface EpochEntry {
  text: string;
  visit: Visit;
}

function formatEpochContent(content: string): string {
  return content
    .replace(/\[\[EPOCH\]\]\s*\n?/g, "")
    .replace(/^●.*\n?/gm, "")
    .trim()
    .replace(/^-+ *\r?\n?/, "")
    .replace(/^(令和|平成|昭和)\d+年\d+月\d+日.*\r?\n?/, "")
    .trim();
}

function formatDate(visitedAt: string): string {
  return DateWrapper.from(visitedAt).format1();
}

export default function Epoch() {
  const state = useExamState();
  const patientId = state.currentPatient?.patientId;
  const [epochs, setEpochs] = useState<EpochEntry[]>([]);
  const [showMenu, setShowMenu] = useState(false);
  const [listContent, setListContent] = useState<string | null>(null);

  const fetchEpochs = useCallback(async () => {
    if (!patientId) {
      setEpochs([]);
      return;
    }
    const results = await searchTextForPatient("[[EPOCH]]", patientId, 200, 0);
    const entries: EpochEntry[] = results.map(([t, v]) => ({
      text: t.content,
      visit: v,
    }));
    entries.sort(
      (a, b) =>
        new Date(b.visit.visitedAt).getTime() -
        new Date(a.visit.visitedAt).getTime()
    );
    setEpochs(entries);
  }, [patientId]);

  useEffect(() => {
    void fetchEpochs();
  }, [fetchEpochs]);

  function makeList(reverse: boolean) {
    const items = reverse ? [...epochs].reverse() : epochs;
    const lines = items.map((e) => {
      const date = formatDate(e.visit.visitedAt);
      const content = formatEpochContent(e.text);
      return `【${date}】${content}`;
    });
    setListContent(lines.join("\n"));
    setShowMenu(false);
  }

  return (
    <div className="flex flex-col gap-2">
      <div className="flex items-center justify-between">
        <div className="font-bold">エポック</div>
        <span
          className="text-xs text-gray-400 hover:text-gray-600 cursor-pointer select-none"
          onClick={() => setShowMenu((v) => !v)}
        >
          ▼
        </span>
      </div>

      {showMenu && (
        <div className="flex flex-col gap-1 text-sm">
          <AppLink
            onClick={() => {
              void fetchEpochs();
              setShowMenu(false);
            }}
          >
            リロード
          </AppLink>
          <AppLink onClick={() => makeList(false)}>
            リスト作成
          </AppLink>
          <AppLink onClick={() => makeList(true)}>
            リスト作成（逆順）
          </AppLink>
        </div>
      )}

      {listContent !== null && (
        <div>
          <AppTextarea
            value={listContent}
            readOnly
            className="w-full h-[10em] text-sm resize-y"
          />
          <AppLink className="text-sm" onClick={() => setListContent(null)}>
            閉じる
          </AppLink>
        </div>
      )}

      {epochs.map((entry, i) => {
        const content = formatEpochContent(entry.text);
        if (!content) return null;
        return (
          <div
            key={i}
            className="border border-gray-200 rounded-md p-2 text-sm"
          >
            <div className="font-bold text-gray-700 border-b border-gray-200 pb-1 mb-1">
              {formatDate(entry.visit.visitedAt)}
            </div>
            <div className="whitespace-pre-wrap">{content}</div>
          </div>
        );
      })}
    </div>
  );
}
