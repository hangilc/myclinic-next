"use client";

import { useRef, useState } from "react";
import { searchShohouSample, searchPrescExampleFull } from "@/lib/api";
import type { PrescExample } from "@/lib/models/presc-example";
import type { IyakuhinMaster } from "@/lib/models/iyakuhin-master";
import {
  DRUG_CATEGORY_NAIFUKU,
  DRUG_CATEGORY_TONPUKU,
  DRUG_CATEGORY_GAIYOU,
} from "@/lib/models/drug-ex";
import { toZenkaku } from "@/lib/zenkaku";
import { cn } from "@/lib/utils";
import AppDialog from "@/components/ui-app/AppDialog";
import AppButton from "@/components/ui-app/AppButton";
import AppInput from "@/components/ui-app/AppInput";
import AppTextarea from "@/components/ui-app/AppTextarea";

interface SearchShohouSampleDialogProps {
  isOpen: boolean;
  onClose: () => void;
}

function formatPrescExample(ex: PrescExample, m: IyakuhinMaster): string {
  const name = m.name;
  switch (ex.category) {
    case DRUG_CATEGORY_NAIFUKU:
      return `${name} ${ex.amount}${m.unit}\n　　${ex.usage} ${ex.days}日分`;
    case DRUG_CATEGORY_TONPUKU:
      return `${name} １回${ex.amount}${m.unit}\n　　${ex.usage} ${ex.days}回分`;
    case DRUG_CATEGORY_GAIYOU:
      return `${name} ${ex.amount}${m.unit}\n　　${ex.usage}`;
    default:
      return "";
  }
}

export default function SearchShohouSampleDialog({
  isOpen,
  onClose,
}: SearchShohouSampleDialogProps) {
  const [searchText, setSearchText] = useState("");
  const [results, setResults] = useState<string[]>([]);
  const [textareaValue, setTextareaValue] = useState("");
  const [copiedVisible, setCopiedVisible] = useState(false);
  const drugIndexRef = useRef(1);
  const inputRef = useRef<HTMLInputElement>(null);

  function handleClose() {
    setSearchText("");
    setResults([]);
    setTextareaValue("");
    setCopiedVisible(false);
    drugIndexRef.current = 1;
    onClose();
  }

  async function doSearch() {
    const t = searchText.trim();
    if (t === "") return;
    const [shohos, prescs] = await Promise.all([
      searchShohouSample(t),
      searchPrescExampleFull(t),
    ]);
    const combined: string[] = [
      ...shohos,
      ...prescs.map(([ex, m]) => formatPrescExample(ex, m)),
    ];
    setResults(combined);
  }

  function handleSelect(text: string) {
    const i = drugIndexRef.current++;
    const idx = toZenkaku(`${i})`);
    setTextareaValue((prev) => prev + `${idx}${text}\n`);
  }

  async function doCopy() {
    if (navigator.clipboard) {
      await navigator.clipboard.writeText(textareaValue);
      setCopiedVisible(true);
      setTimeout(() => {
        setCopiedVisible(false);
        handleClose();
      }, 800);
    }
  }

  return (
    <AppDialog
      open={isOpen}
      onClose={handleClose}
      title="処方サンプル検索"
      className="max-w-125"
      footer={
        <AppButton size="sm" variant="outline" onClick={handleClose}>
          閉じる
        </AppButton>
      }
    >
      <AppTextarea
        readOnly
        value={textareaValue}
        className="h-[10em] resize-y mb-1 text-sm"
      />
      <div className="flex items-center gap-2 mb-3">
        <AppButton size="sm" variant="outline" onClick={doCopy}>
          コピー
        </AppButton>
        {copiedVisible && (
          <div className="text-[#3182ce] text-sm">Copied!</div>
        )}
      </div>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          doSearch();
        }}
      >
        <div className="flex items-center gap-2">
          <AppInput
            ref={inputRef}
            size="sm"
            value={searchText}
            onChange={(e) => setSearchText(e.target.value)}
            autoFocus
          />
          <AppButton size="sm" type="submit">
            検索
          </AppButton>
        </div>
      </form>
      <div className="mt-2 max-h-[10em] overflow-y-auto border border-gray-200 rounded-sm">
        {results.map((text, idx) => (
          <div
            key={idx}
            className={cn(
              "px-2 py-1 cursor-pointer text-sm whitespace-pre-wrap hover:bg-gray-100",
              idx % 2 === 1 ? "bg-transparent" : "bg-[rgba(255,255,200,0.3)]"
            )}
            onClick={() => handleSelect(text)}
          >
            {text}
          </div>
        ))}
      </div>
    </AppDialog>
  );
}
