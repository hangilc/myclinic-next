"use client";

import { useEffect, useRef, useState } from "react";
import type { Text as ModelText } from "@/lib/models/text";
import type { Patient } from "@/lib/models/patient";
import { listPrescTextForPatient, type PrescTextEntry } from "@/lib/api";
import { parseDrugLine } from "@/lib/denshi-shohou/parse-shohou3";
import type { PrescInfoData } from "@/lib/denshi-shohou/presc-info";
import {
  amountDisp,
  daysTimesDisp,
  usageDisp,
} from "@/lib/denshi-shohou/disp/disp-util";
import { cn } from "@/lib/utils";
import AppDialog from "@/components/ui-app/AppDialog";
import AppButton from "@/components/ui-app/AppButton";
import AppInput from "@/components/ui-app/AppInput";
import AppLink from "@/components/ui-app/AppLink";

const N_PER_PAGE = 10;

interface PrescHistoryDialogProps {
  isOpen: boolean;
  onClose: () => void;
  patient: Patient;
}

interface PrescEntry {
  textId: number;
  visitedAt: string;
  drugNames: string[];
  displayContent: string;
  isDenshi: boolean;
}

function isShohousen(s: string): boolean {
  return /^院外処方[ 　]*\nＲｐ）[ 　]*/.test(s);
}

function parseShohouDrugs(src: string): string[] {
  const lines = src.split(/\r\n|\n/);
  const drugNames: string[] = [];
  for (const line of lines) {
    const digitMatch = /^[ 　]*[0-9０-９]+[)）]/.exec(line);
    const startsWithSpace = /^[ 　]+/.exec(line);
    if (!digitMatch && !startsWithSpace) continue;
    let cleanLine = line;
    if (digitMatch) {
      cleanLine = line.substring(digitMatch[0].length);
    } else if (startsWithSpace) {
      cleanLine = line.substring(startsWithSpace[0].length);
    }
    const parsed = parseDrugLine(cleanLine);
    if (parsed && parsed.name) {
      drugNames.push(parsed.name);
    }
  }
  return drugNames;
}

function parseDenshiShohou(memo: string | undefined): PrescInfoData | undefined {
  if (!memo) return undefined;
  try {
    const parsed = JSON.parse(memo);
    if (parsed && parsed.kind === "shohou" && parsed.shohou) {
      return parsed.shohou as PrescInfoData;
    }
  } catch { /* ignore */ }
  return undefined;
}

function getDenshiDrugNames(data: PrescInfoData): string[] {
  const names: string[] = [];
  for (const group of data.RP剤情報グループ) {
    for (const drug of group.薬品情報グループ) {
      if (drug.薬品レコード.薬品名称) {
        names.push(drug.薬品レコード.薬品名称);
      }
    }
  }
  return names;
}

function denshiToDisplayContent(data: PrescInfoData): string {
  const lines: string[] = [];
  lines.push("院外処方（電子）");
  lines.push("Ｒｐ）");
  data.RP剤情報グループ.forEach((group, i) => {
    const drugs = group.薬品情報グループ.map((d) => {
      const name = d.薬品レコード.薬品名称;
      const amount = amountDisp(d.薬品レコード);
      return `${name} ${amount}`;
    });
    const usage = usageDisp(group);
    const daysTimes = daysTimesDisp(group);
    lines.push(`${i + 1}）${drugs.join("\n  ")}`);
    lines.push(`  ${usage} ${daysTimes}`);
  });
  return lines.join("\n");
}

function convertEntry(entry: PrescTextEntry): PrescEntry | undefined {
  const { text, visitedAt } = entry;
  // Denshi shohou (memo-based)
  const denshi = parseDenshiShohou(text.memo);
  if (denshi) {
    return {
      textId: text.textId,
      visitedAt,
      drugNames: getDenshiDrugNames(denshi),
      displayContent: denshiToDisplayContent(denshi),
      isDenshi: true,
    };
  }
  // Old text-based shohou
  if (isShohousen(text.content)) {
    return {
      textId: text.textId,
      visitedAt,
      drugNames: parseShohouDrugs(text.content),
      displayContent: text.content,
      isDenshi: false,
    };
  }
  return undefined;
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

export default function PrescHistoryDialog({
  isOpen,
  onClose,
  patient,
}: PrescHistoryDialogProps) {
  const [allEntries, setAllEntries] = useState<PrescEntry[]>([]);
  const [filteredEntries, setFilteredEntries] = useState<PrescEntry[]>([]);
  const [page, setPage] = useState(0);
  const [loading, setLoading] = useState(false);
  const [showSearch, setShowSearch] = useState(false);
  const [searchText, setSearchText] = useState("");
  const [showDrugNames, setShowDrugNames] = useState(false);
  const [drugNames, setDrugNames] = useState<{ name: string; at: string }[]>([]);
  const [drugNamesSort, setDrugNamesSort] = useState<"date" | "name">("date");
  const resultRef = useRef<HTMLDivElement>(null);
  const searchInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!isOpen) return;
    setAllEntries([]);
    setFilteredEntries([]);
    setPage(0);
    setShowSearch(false);
    setSearchText("");
    setShowDrugNames(false);
    setDrugNames([]);
    setLoading(true);
    void loadAll();
  }, [isOpen, patient.patientId]);

  async function loadAll() {
    try {
      const raw = await listPrescTextForPatient(patient.patientId);
      const entries = raw.flatMap((entry) => {
        const converted = convertEntry(entry);
        return converted ? [converted] : [];
      });
      setAllEntries(entries);
      setFilteredEntries(entries);
    } catch {
      alert("処方履歴の読み込みに失敗しました。");
    } finally {
      setLoading(false);
    }
  }

  const totalPages = Math.ceil(filteredEntries.length / N_PER_PAGE);
  const current = filteredEntries.slice(page * N_PER_PAGE, (page + 1) * N_PER_PAGE);

  function gotoPage(p: number) {
    setPage(p);
    resultRef.current?.scrollTo(0, 0);
  }

  function applyFilter(text: string) {
    if (text === "") {
      setFilteredEntries(allEntries);
    } else {
      setFilteredEntries(
        allEntries.filter((entry) =>
          entry.drugNames.some((d) => d.indexOf(text) >= 0) ||
          entry.displayContent.indexOf(text) >= 0
        ),
      );
    }
    setPage(0);
  }

  function doSearch() {
    applyFilter(searchText);
  }

  function toggleSearch() {
    if (showSearch) {
      setShowSearch(false);
    } else {
      setShowSearch(true);
      setShowDrugNames(false);
      setTimeout(() => searchInputRef.current?.focus(), 100);
    }
  }

  function buildDrugNames() {
    if (showDrugNames) {
      setShowDrugNames(false);
      return;
    }
    const map: Record<string, string> = {};
    for (const entry of allEntries) {
      entry.drugNames.forEach((name) => {
        if (!map[name]) {
          map[name] = entry.visitedAt.substring(0, 10);
        }
      });
    }
    const list = Object.entries(map).map(([name, at]) => ({ name, at }));
    sortDrugList(list, drugNamesSort);
    setDrugNames(list);
    setShowDrugNames(true);
  }

  function sortDrugList(
    list: { name: string; at: string }[],
    sort: "date" | "name",
  ) {
    if (sort === "date") {
      list.sort((a, b) => -a.at.localeCompare(b.at));
    } else {
      list.sort((a, b) => a.name.localeCompare(b.name));
    }
  }

  function handleSortChange(sort: "date" | "name") {
    setDrugNamesSort(sort);
    const list = [...drugNames];
    sortDrugList(list, sort);
    setDrugNames(list);
  }

  function handleDrugClick(name: string) {
    setSearchText(name);
    applyFilter(name);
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
          </span>,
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
      title="処方履歴"
      className="max-w-[480px]"
      footer={
        <AppButton size="sm" variant="outline" onClick={onClose}>
          閉じる
        </AppButton>
      }
    >
      <div className="text-sm font-bold mb-2">
        ({patient.patientId}) {patient.lastName}{patient.firstName}
      </div>

      {loading ? (
        <div className="text-gray-500">読み込み中...</div>
      ) : (
        <>
          {totalPages > 0 && (
            <div className="flex flex-wrap items-center gap-2 mb-2 text-sm">
              <AppLink
                onClick={() => gotoPage(0)}
                className={cn(page > 0 ? "" : "text-gray-400")}
              >
                最初へ
              </AppLink>
              <AppLink
                onClick={() => page > 0 && gotoPage(page - 1)}
                className={cn(page > 0 ? "" : "text-gray-400")}
              >
                前へ
              </AppLink>
              <div className="font-bold">
                {page + 1} / {totalPages}
              </div>
              <AppLink
                onClick={() => page < totalPages - 1 && gotoPage(page + 1)}
                className={cn(page < totalPages - 1 ? "" : "text-gray-400")}
              >
                次へ
              </AppLink>
              <AppLink
                onClick={() => gotoPage(totalPages - 1)}
                className={cn(page < totalPages - 1 ? "" : "text-gray-400")}
              >
                最後へ
              </AppLink>
              <AppLink onClick={buildDrugNames}>薬剤一覧</AppLink>
              <AppLink onClick={toggleSearch}>検索</AppLink>
            </div>
          )}

          {showSearch && (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                doSearch();
              }}
            >
              <div className="flex items-center gap-2 mb-2">
                <AppInput
                  ref={searchInputRef}
                  size="sm"
                  value={searchText}
                  onChange={(e) => setSearchText(e.target.value)}
                />
                <AppButton size="sm" type="submit">
                  検索
                </AppButton>
              </div>
            </form>
          )}

          {showDrugNames && drugNames.length > 0 && (
            <div className="mb-2">
              <div className="flex items-center gap-3 mb-1 text-sm">
                <label>
                  <input
                    type="radio"
                    checked={drugNamesSort === "date"}
                    onChange={() => handleSortChange("date")}
                  />{" "}
                  日付順
                </label>
                <label>
                  <input
                    type="radio"
                    checked={drugNamesSort === "name"}
                    onChange={() => handleSortChange("name")}
                  />{" "}
                  名前順
                </label>
              </div>
              <div className="border border-gray-300 p-2 max-h-[200px] overflow-y-auto text-sm">
                {drugNames.map((item) => (
                  <div
                    key={item.name}
                    className="cursor-pointer even:bg-gray-100 px-1"
                    onClick={() => handleDrugClick(item.name)}
                  >
                    {item.name}
                  </div>
                ))}
              </div>
            </div>
          )}

          <div
            ref={resultRef}
            className="max-h-[30em] overflow-y-auto border border-gray-300 p-2 text-sm"
          >
            {allEntries.length === 0 ? (
              <div className="text-gray-500 text-center py-10">
                処方履歴が見つかりません。
              </div>
            ) : current.length === 0 ? (
              <div className="text-gray-500 text-center py-10">
                該当なし
              </div>
            ) : (
              <div className="flex flex-col gap-2">
                {current.map((entry) => (
                  <div
                    key={entry.textId}
                    className={cn(
                      "border rounded-sm p-2",
                      entry.isDenshi ? "border-[#bee3f8]" : "border-gray-300"
                    )}
                  >
                    <div className="font-bold text-[green] mb-1">
                      {formatDate(entry.visitedAt)}
                      {entry.isDenshi && (
                        <span className="text-[#3182ce] text-xs ml-2">
                          電子
                        </span>
                      )}
                    </div>
                    <div className="whitespace-pre-wrap leading-[1.4]">
                      {highlightText(entry.displayContent, searchText)}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </>
      )}
    </AppDialog>
  );
}
