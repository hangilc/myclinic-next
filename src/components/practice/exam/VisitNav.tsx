"use client";

import { ChevronLeft, ChevronRight } from "lucide-react";
import { cn } from "@/lib/utils";
import { appButtonVariants } from "@/components/ui-app/AppButton";

// Build a compact page list: first and last page are always shown, plus a
// window around the current page; gaps are collapsed into an ellipsis marker.
function getPageItems(
  currentPage: number,
  totalPages: number
): (number | "ellipsis")[] {
  const window = 1; // pages to show on each side of the current page
  const shown = new Set<number>([1, totalPages]);
  for (let p = currentPage - window; p <= currentPage + window; p++) {
    if (p >= 1 && p <= totalPages) shown.add(p);
  }
  const sorted = Array.from(shown).sort((a, b) => a - b);
  const items: (number | "ellipsis")[] = [];
  let prev = 0;
  for (const p of sorted) {
    if (prev && p - prev > 1) items.push("ellipsis");
    items.push(p);
    prev = p;
  }
  return items;
}

interface VisitNavProps {
  visitCount: number;
  visitPageSize: number;
  visitPage: number;
  onPageChange: (page: number) => void;
}

export default function VisitNav({
  visitCount,
  visitPageSize,
  visitPage,
  onPageChange,
}: VisitNavProps) {
  const totalPages = Math.max(1, Math.ceil(visitCount / visitPageSize));
  const currentPage = visitPage + 1;
  const pages = getPageItems(currentPage, totalPages);

  if (totalPages < 2) return null;

  return (
    <div className="flex flex-wrap items-center gap-2">
      <button
        type="button"
        aria-label="前へ"
        disabled={currentPage <= 1}
        className={cn(appButtonVariants({ variant: "default", size: "sm" }))}
        onClick={() => onPageChange(visitPage - 1)}
      >
        <ChevronLeft size={14} />
      </button>
      {pages.map((page, i) =>
        page === "ellipsis" ? (
          <span key={`ellipsis-${i}`} className="px-1 text-sm text-gray-500">
            …
          </span>
        ) : (
          <button
            key={page}
            type="button"
            className={cn(
              appButtonVariants({ variant: "default", size: "sm" }),
              page === currentPage && "font-bold border-gray-700"
            )}
            onClick={() => onPageChange(page - 1)}
          >
            {page}
          </button>
        )
      )}
      <button
        type="button"
        aria-label="次へ"
        disabled={currentPage >= totalPages}
        className={cn(appButtonVariants({ variant: "default", size: "sm" }))}
        onClick={() => onPageChange(visitPage + 1)}
      >
        <ChevronRight size={14} />
      </button>
      <span className="text-sm">
        {currentPage} / {totalPages}
      </span>
    </div>
  );
}
