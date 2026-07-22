"use client";

import { useRef, useState } from "react";
import { toZenkaku } from "@/lib/zenkaku";
import type { RP剤情報 } from "@/lib/denshi-shohou/presc-info";
import { deepCloneRP剤情報 } from "@/lib/denshi-shohou/presc-info";
import { cn } from "@/lib/utils";
import AppButton from "@/components/ui-app/AppButton";

interface GroupReorderPaneProps {
  groups: RP剤情報[];
  onEnter: (groups: RP剤情報[]) => void;
  onCancel: () => void;
}

function groupRep(group: RP剤情報): string {
  if (group.薬品情報グループ.length === 0) {
    return "(no drug)";
  }
  return group.薬品情報グループ[0].薬品レコード.薬品名称;
}

export default function GroupReorderPane({
  groups,
  onEnter,
  onCancel,
}: GroupReorderPaneProps) {
  const [ordered, setOrdered] = useState<RP剤情報[]>(() =>
    groups.map(deepCloneRP剤情報)
  );
  const [dragIndex, setDragIndex] = useState<number | null>(null);
  const dragIndexRef = useRef<number | null>(null);
  const itemRefs = useRef<(HTMLDivElement | null)[]>([]);

  function handleDragStart(index: number, e: React.DragEvent) {
    setDragIndex(index);
    dragIndexRef.current = index;
    e.dataTransfer.effectAllowed = "move";
  }

  function handleDragEnd() {
    setDragIndex(null);
    dragIndexRef.current = null;
  }

  function handleDragOver(e: React.DragEvent, overIdx: number) {
    e.preventDefault();
    const fromIdx = dragIndexRef.current;
    if (fromIdx === null || fromIdx === overIdx) return;

    const el = itemRefs.current[overIdx];
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const midY = rect.top + rect.height / 2;

    // Only swap when cursor crosses the midpoint in the direction of movement
    if (fromIdx < overIdx && e.clientY < midY) return;
    if (fromIdx > overIdx && e.clientY > midY) return;

    setOrdered((prev) => {
      const newOrdered = [...prev];
      const [moved] = newOrdered.splice(fromIdx, 1);
      newOrdered.splice(overIdx, 0, moved);
      return newOrdered;
    });
    dragIndexRef.current = overIdx;
    setDragIndex(overIdx);
  }

  return (
    <div>
      <div className="font-bold mb-1.5">
        薬剤グループ順序編集
      </div>
      <div>
        {ordered.map((g, index) => (
          <div
            key={index}
            ref={(el: HTMLDivElement | null) => { itemRefs.current[index] = el; }}
            draggable
            onDragStart={(e) => handleDragStart(index, e)}
            onDragEnd={handleDragEnd}
            onDragOver={(e) => handleDragOver(e, index)}
            className={cn(
              "cursor-grab select-none p-2 my-1 border border-gray-200 rounded-md",
              dragIndex === index ? "bg-[#ebf8ff] opacity-50" : "bg-white",
              dragIndex === null && "hover:bg-gray-50"
            )}
          >
            {toZenkaku(`${index + 1})`)} {groupRep(g)}
          </div>
        ))}
      </div>
      <div className="mt-2.5 flex gap-1.5">
        <AppButton size="sm" onClick={() => onEnter(ordered)}>
          決定
        </AppButton>
        <AppButton size="sm" variant="outline" onClick={onCancel}>
          キャンセル
        </AppButton>
      </div>
    </div>
  );
}
