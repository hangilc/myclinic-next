"use client";

import { useRef, useState } from "react";
import type { 薬品情報 } from "@/lib/denshi-shohou/presc-info";
import { deepClone薬品情報 } from "@/lib/denshi-shohou/presc-info";
import { cn } from "@/lib/utils";
import AppButton from "@/components/ui-app/AppButton";

interface DrugReorderPaneProps {
  drugs: 薬品情報[];
  onEnter: (drugs: 薬品情報[]) => void;
  onCancel: () => void;
}

function drugRep(drug: 薬品情報): string {
  return drug.薬品レコード.薬品名称 || "（未設定）";
}

export default function DrugReorderPane({
  drugs,
  onEnter,
  onCancel,
}: DrugReorderPaneProps) {
  const [ordered, setOrdered] = useState<薬品情報[]>(() =>
    drugs.map(deepClone薬品情報)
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
        薬剤順序編集
      </div>
      <div>
        {ordered.map((drug, index) => (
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
            {drugRep(drug)}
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
