"use client";

import { useState } from "react";
import { toHankaku } from "@/lib/zenkaku";
import type { RP剤情報 } from "@/lib/denshi-shohou/presc-info";
import { deepCloneRP剤情報 } from "@/lib/denshi-shohou/presc-info";
import SelectDrugForm from "./SelectDrugForm";
import AppButton from "@/components/ui-app/AppButton";
import AppInput from "@/components/ui-app/AppInput";
import AppLink from "@/components/ui-app/AppLink";

interface BatchPaneProps {
  groups: RP剤情報[];
  onEnter: (groups: RP剤情報[]) => void;
  onCancel: () => void;
}

export default function BatchPane({
  groups: initialGroups,
  onEnter,
  onCancel,
}: BatchPaneProps) {
  const [working, setWorking] = useState<RP剤情報[]>(() =>
    initialGroups.map(deepCloneRP剤情報)
  );
  const [selectedGroups, setSelectedGroups] = useState<Set<number>>(new Set());
  const [selectedDrugs, setSelectedDrugs] = useState<Map<number, Set<number>>>(
    new Map()
  );

  function handleSelectionChange(
    groups: Set<number>,
    drugs: Map<number, Set<number>>
  ) {
    setSelectedGroups(groups);
    setSelectedDrugs(drugs);
  }

  function clearSelection() {
    setSelectedGroups(new Set());
    setSelectedDrugs(new Map());
  }

  const [daysInput, setDaysInput] = useState("");
  const [showDaysInput, setShowDaysInput] = useState(false);
  const [daysError, setDaysError] = useState("");

  function doChangeDays() {
    const targetIndices = [...selectedGroups].filter(
      (gi) => working[gi].剤形レコード.剤形区分 === "内服"
    );
    if (targetIndices.length === 0) return;
    setDaysError("");
    setDaysInput("");
    setShowDaysInput(true);
  }

  function doApplyDays() {
    const targetIndices = [...selectedGroups].filter(
      (gi) => working[gi].剤形レコード.剤形区分 === "内服"
    );
    const converted = toHankaku(daysInput);
    const newDays = parseInt(converted);
    if (isNaN(newDays) || newDays <= 0) {
      setDaysError("日数が正の整数でありません。");
      return;
    }
    setWorking((prev) =>
      prev.map((g, i) => {
        if (targetIndices.includes(i)) {
          return {
            ...g,
            剤形レコード: { ...g.剤形レコード, 調剤数量: newDays },
          };
        }
        return g;
      })
    );
    setShowDaysInput(false);
  }

  function packingState() {
    const pre: { group: RP剤情報; index: number }[] = [];
    const selected: { group: RP剤情報; index: number }[] = [];
    const inBlock: { group: RP剤情報; index: number }[] = [];
    const post: { group: RP剤情報; index: number }[] = [];
    const n = working.length;
    let i = 0;
    for (; i < n; i++) {
      if (selectedGroups.has(i)) break;
      pre.push({ group: working[i], index: i });
    }
    let j = n - 1;
    for (; j >= 0; j--) {
      if (selectedGroups.has(j)) break;
      post.unshift({ group: working[j], index: j });
    }
    for (; i <= j; i++) {
      if (selectedGroups.has(i)) {
        selected.push({ group: working[i], index: i });
      } else {
        inBlock.push({ group: working[i], index: i });
      }
    }
    return { pre, selected, inBlock, post };
  }

  function reorderGroups(
    ordered: { group: RP剤情報; index: number }[]
  ): RP剤情報[] {
    return ordered.map((item) => item.group);
  }

  function rebuildSelection(
    ordered: { group: RP剤情報; index: number }[]
  ) {
    const newSelectedGroups = new Set<number>();
    const newSelectedDrugs = new Map<number, Set<number>>();
    ordered.forEach((item, newIndex) => {
      if (selectedGroups.has(item.index)) {
        newSelectedGroups.add(newIndex);
        const oldDrugs = selectedDrugs.get(item.index);
        if (oldDrugs) {
          newSelectedDrugs.set(newIndex, new Set(oldDrugs));
        }
      }
    });
    setSelectedGroups(newSelectedGroups);
    setSelectedDrugs(newSelectedDrugs);
  }

  function doMoveUp() {
    const ps = packingState();
    let ordered: { group: RP剤情報; index: number }[];
    if (ps.inBlock.length > 0) {
      ordered = [...ps.pre, ...ps.selected, ...ps.inBlock, ...ps.post];
    } else {
      if (ps.pre.length === 0) return;
      const moved = ps.pre.pop()!;
      ps.post.unshift(moved);
      ordered = [...ps.pre, ...ps.selected, ...ps.post];
    }
    setWorking(reorderGroups(ordered));
    rebuildSelection(ordered);
  }

  function doMoveDown() {
    const ps = packingState();
    let ordered: { group: RP剤情報; index: number }[];
    if (ps.inBlock.length > 0) {
      ordered = [...ps.pre, ...ps.inBlock, ...ps.selected, ...ps.post];
    } else {
      if (ps.post.length === 0) return;
      const moved = ps.post.shift()!;
      ps.pre.push(moved);
      ordered = [...ps.pre, ...ps.selected, ...ps.post];
    }
    setWorking(reorderGroups(ordered));
    rebuildSelection(ordered);
  }

  function doDelete() {
    const newWorking: RP剤情報[] = [];
    working.forEach((group, gi) => {
      if (!selectedGroups.has(gi)) {
        newWorking.push(group);
        return;
      }
      const drugSet = selectedDrugs.get(gi);
      if (!drugSet || drugSet.size === 0) {
        newWorking.push(group);
        return;
      }
      const remainingDrugs = group.薬品情報グループ.filter(
        (_, di) => !drugSet.has(di)
      );
      if (remainingDrugs.length > 0) {
        newWorking.push({ ...group, 薬品情報グループ: remainingDrugs });
      }
    });
    setWorking(newWorking);
    clearSelection();
  }

  return (
    <div>
      <div className="font-bold mb-1.5">
        選択操作
      </div>
      <SelectDrugForm
        groups={working}
        selectedGroups={selectedGroups}
        selectedDrugs={selectedDrugs}
        onSelectionChange={handleSelectionChange}
      />
      {showDaysInput && (
        <form
          className="mt-1.5 flex items-center gap-1.5"
          onSubmit={(e) => { e.preventDefault(); doApplyDays(); }}
        >
          <div>日数：</div>
          <AppInput
            size="sm"
            className="w-[60px]"
            value={daysInput}
            onChange={(e) => setDaysInput(e.target.value)}
            autoFocus
          />
          <AppButton size="sm" type="submit">設定</AppButton>
          <AppButton size="sm" type="button" variant="outline" onClick={() => setShowDaysInput(false)}>取消</AppButton>
          {daysError && <div className="text-[#e53e3e] text-sm">{daysError}</div>}
        </form>
      )}
      <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
        <AppLink onClick={doChangeDays}>日数変更</AppLink>
        <AppLink onClick={doMoveUp}>上へ</AppLink>
        <AppLink onClick={doMoveDown}>下へ</AppLink>
        <AppLink onClick={doDelete}>削除</AppLink>
        <AppButton size="sm" onClick={() => onEnter(working)}>
          決定
        </AppButton>
        <AppButton size="sm" variant="outline" onClick={onCancel}>
          キャンセル
        </AppButton>
      </div>
    </div>
  );
}
