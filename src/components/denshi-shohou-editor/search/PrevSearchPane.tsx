"use client";

import { useEffect, useState } from "react";
import { listPrescForPatient } from "@/lib/api";
import type { RP剤情報 } from "@/lib/denshi-shohou/presc-info";
import type { Text } from "@/lib/models/text";
import type { Visit } from "@/lib/models/visit";
import {
  type PrevSearchItem,
  textToPrevSearchItem,
  isShohouText,
  listDrugNames,
  filterItemsByDrugName,
} from "./helpers";
import PrevSearchRep from "./PrevSearchRep";
import PrevSearchForm from "./PrevSearchForm";
import { cn } from "@/lib/utils";
import AppButton from "@/components/ui-app/AppButton";
import AppLink from "@/components/ui-app/AppLink";

interface PrevSearchPaneProps {
  patientId: number;
  onSelect: (groups: RP剤情報[]) => void;
  onClose: () => void;
}

const ITEMS_PER_PAGE = 10;

export default function PrevSearchPane({
  patientId,
  onSelect,
  onClose,
}: PrevSearchPaneProps) {
  const [allItems, setAllItems] = useState<PrevSearchItem[]>([]);
  const [filteredItems, setFilteredItems] = useState<PrevSearchItem[]>([]);
  const [currentPage, setCurrentPage] = useState(0);
  const [editingIndex, setEditingIndex] = useState<number | null>(null);
  const [showNameList, setShowNameList] = useState(false);
  const [drugNames, setDrugNames] = useState<string[] | null>(null);
  const [selectedDrugName, setSelectedDrugName] = useState<string>("");
  const [initialSelection, setInitialSelection] = useState<{ groupIndex: number; drugIndex: number } | undefined>(undefined);

  useEffect(() => {
    loadHistory();
  }, [patientId]);

  async function loadHistory() {
    try {
      const candidates: [Text, Visit][] = await listPrescForPatient(
        patientId,
        1000,
        0
      );
      const items: PrevSearchItem[] = [];
      for (const [t, v] of candidates) {
        if (!isShohouText(t)) continue;
        try {
          items.push(textToPrevSearchItem(t, v));
        } catch (e) {
          console.error("Failed to convert text to search item:", e, t);
        }
      }
      setAllItems(items);
      setFilteredItems(items);
    } catch (error) {
      console.error("Failed to load prescription history:", error);
      const msg = error instanceof Error ? error.message : String(error);
      alert(`処方履歴の読み込みに失敗しました。patientId=${patientId}\n${msg}`);
    }
  }

  const totalPages = Math.ceil(filteredItems.length / ITEMS_PER_PAGE);
  const pageItems = filteredItems.slice(
    currentPage * ITEMS_PER_PAGE,
    (currentPage + 1) * ITEMS_PER_PAGE
  );

  function handlePageChange(page: number) {
    setCurrentPage(page);
    setEditingIndex(null);
  }

  function handleNameList() {
    if (showNameList) {
      setShowNameList(false);
    } else {
      if (drugNames === null) {
        setDrugNames(listDrugNames(allItems));
      }
      setShowNameList(true);
    }
  }

  function handleNameClick(name: string) {
    setSelectedDrugName(name);
    setFilteredItems(filterItemsByDrugName(allItems, name));
    setCurrentPage(0);
    setShowNameList(false);
    setEditingIndex(null);
  }

  function handleSelect(groups: RP剤情報[]) {
    onSelect(groups);
    setEditingIndex(null);
  }

  // The global page index for a page item
  function globalIndex(pageIdx: number): number {
    return currentPage * ITEMS_PER_PAGE + pageIdx;
  }

  return (
    <div>
      <div className="flex justify-between items-center mb-1.5">
        <div className="font-bold">
          過去の処方
        </div>
        <AppButton size="sm" variant="outline" onClick={onClose}>
          閉じる
        </AppButton>
      </div>
      {/* Top nav */}
      <div className="flex justify-between items-center mb-1.5">
        <NavBar
          currentPage={currentPage}
          totalPages={totalPages}
          onPageChange={handlePageChange}
        />
        <AppButton size="sm" variant="outline" onClick={handleNameList}>
          薬剤リスト
        </AppButton>
      </div>
      {/* Name list */}
      {showNameList && drugNames && (
        <div className="mb-1.5 p-1.5 border border-gray-200 rounded-md max-h-[200px] overflow-y-auto">
          {drugNames.map((name, i) => (
            <AppLink
              key={i}
              className="block hover:underline"
              onClick={() => handleNameClick(name)}
            >
              {name}
            </AppLink>
          ))}
        </div>
      )}
      {/* Items */}
      {pageItems.map((item, pageIdx) => {
        const gi = globalIndex(pageIdx);
        const isEditing = editingIndex === gi;
        return (
          <div
            key={gi}
            className="mb-1.5 border border-gray-300 rounded-md p-2.5"
          >
            <div
              className="font-bold cursor-pointer mb-1"
              onClick={() => setEditingIndex(isEditing ? null : gi)}
            >
              {item.title}
            </div>
            <div>Ｒｐ）</div>
            {isEditing ? (
              <PrevSearchForm
                groups={item.groups}
                selectedName={selectedDrugName || undefined}
                initialSelection={initialSelection}
                onSelect={handleSelect}
                onCancel={() => setEditingIndex(null)}
              />
            ) : (
              <PrevSearchRep
                groups={item.groups}
                selectedName={selectedDrugName || undefined}
                onClickGroup={() => {
                  setInitialSelection(undefined);
                  setEditingIndex(gi);
                }}
                onClickDrug={(groupIndex, drugIndex) => {
                  setInitialSelection({ groupIndex, drugIndex });
                  setEditingIndex(gi);
                }}
              />
            )}
          </div>
        );
      })}
      {/* Bottom nav */}
      <NavBar
        currentPage={currentPage}
        totalPages={totalPages}
        onPageChange={handlePageChange}
      />
      <div className="mt-2.5">
        <AppButton size="sm" variant="outline" onClick={onClose}>
          閉じる
        </AppButton>
      </div>
    </div>
  );
}

function NavBar({
  currentPage,
  totalPages,
  onPageChange,
}: {
  currentPage: number;
  totalPages: number;
  onPageChange: (page: number) => void;
}) {
  if (totalPages <= 1) return null;
  return (
    <div className="flex flex-wrap items-center gap-1">
      {currentPage > 0 && (
        <AppLink onClick={() => onPageChange(currentPage - 1)}>
          &lt;
        </AppLink>
      )}
      {Array.from({ length: totalPages }, (_, i) => (
        <AppLink
          key={i}
          className={cn("px-1", i === currentPage && "text-black font-bold")}
          onClick={() => onPageChange(i)}
        >
          {i + 1}
        </AppLink>
      ))}
      {currentPage < totalPages - 1 && (
        <AppLink onClick={() => onPageChange(currentPage + 1)}>
          &gt;
        </AppLink>
      )}
    </div>
  );
}
