"use client";

import { useState } from "react";
import { toZenkaku } from "@/lib/zenkaku";
import { daysTimesDisp } from "@/lib/denshi-shohou/disp/disp-util";
import type { RP剤情報 } from "@/lib/denshi-shohou/presc-info";
import { deepCloneRP剤情報 } from "@/lib/denshi-shohou/presc-info";
import { prevDrugRep } from "./helpers";
import AppButton from "@/components/ui-app/AppButton";
import AppLink from "@/components/ui-app/AppLink";

interface PrevSearchFormProps {
  groups: RP剤情報[];
  selectedName?: string;
  initialSelection?: { groupIndex: number; drugIndex: number };
  onSelect: (groups: RP剤情報[]) => void;
  onCancel: () => void;
}

export default function PrevSearchForm({
  groups,
  selectedName,
  initialSelection,
  onSelect,
  onCancel,
}: PrevSearchFormProps) {
  const [selectedGroups, setSelectedGroups] = useState<Set<number>>(() => {
    if (initialSelection) {
      return new Set([initialSelection.groupIndex]);
    }
    const s = new Set<number>();
    groups.forEach((_, i) => s.add(i));
    return s;
  });
  const [selectedDrugs, setSelectedDrugs] = useState<Map<number, Set<number>>>(() => {
    if (initialSelection) {
      const m = new Map<number, Set<number>>();
      m.set(initialSelection.groupIndex, new Set([initialSelection.drugIndex]));
      return m;
    }
    const m = new Map<number, Set<number>>();
    groups.forEach((g, gi) => {
      const ds = new Set<number>();
      g.薬品情報グループ.forEach((_, di) => ds.add(di));
      m.set(gi, ds);
    });
    return m;
  });

  function handleGroupChange(gi: number, checked: boolean) {
    const newGroups = new Set(selectedGroups);
    const newDrugs = new Map([...selectedDrugs].map(([k, v]) => [k, new Set(v)]));
    if (checked) {
      newGroups.add(gi);
      const ds = new Set<number>();
      groups[gi].薬品情報グループ.forEach((_, di) => ds.add(di));
      newDrugs.set(gi, ds);
    } else {
      newGroups.delete(gi);
      newDrugs.set(gi, new Set());
    }
    setSelectedGroups(newGroups);
    setSelectedDrugs(newDrugs);
  }

  function handleDrugChange(gi: number, di: number, checked: boolean) {
    const newGroups = new Set(selectedGroups);
    const newDrugs = new Map([...selectedDrugs].map(([k, v]) => [k, new Set(v)]));
    const ds = newDrugs.get(gi) ?? new Set<number>();
    if (checked) {
      ds.add(di);
      newGroups.add(gi);
    } else {
      ds.delete(di);
      if (ds.size === 0) newGroups.delete(gi);
    }
    newDrugs.set(gi, ds);
    setSelectedGroups(newGroups);
    setSelectedDrugs(newDrugs);
  }

  function doSelectAll() {
    const sg = new Set<number>();
    const sd = new Map<number, Set<number>>();
    groups.forEach((g, gi) => {
      sg.add(gi);
      const ds = new Set<number>();
      g.薬品情報グループ.forEach((_, di) => ds.add(di));
      sd.set(gi, ds);
    });
    setSelectedGroups(sg);
    setSelectedDrugs(sd);
  }

  function doUnselectAll() {
    setSelectedGroups(new Set());
    setSelectedDrugs(new Map());
  }

  function doEnter() {
    const result: RP剤情報[] = [];
    groups.forEach((group, gi) => {
      if (!selectedGroups.has(gi)) return;
      const drugSet = selectedDrugs.get(gi);
      if (!drugSet || drugSet.size === 0) return;
      const cloned = deepCloneRP剤情報(group);
      cloned.薬品情報グループ = cloned.薬品情報グループ.filter((_, di) =>
        drugSet.has(di)
      );
      if (cloned.薬品情報グループ.length > 0) {
        result.push(cloned);
      }
    });
    if (result.length === 0) {
      alert("薬剤が選択されていません。");
      return;
    }
    onSelect(result);
  }

  return (
    <div>
      <div className="grid grid-cols-[auto_1fr] gap-x-1 gap-y-0.5">
        {groups.map((group, gi) => (
          <div key={gi} className="contents">
            <div>
              <input
                type="checkbox"
                checked={selectedGroups.has(gi)}
                onChange={(e) => handleGroupChange(gi, e.target.checked)}
              />
              {toZenkaku(`${gi + 1})`)}
            </div>
            <div>
              {group.薬品情報グループ.map((drug, di) => (
                <div key={di}>
                  {group.薬品情報グループ.length > 1 && (
                    <input
                      type="checkbox"
                      checked={selectedDrugs.get(gi)?.has(di) ?? false}
                      onChange={(e) =>
                        handleDrugChange(gi, di, e.target.checked)
                      }
                    />
                  )}
                  <span
                    dangerouslySetInnerHTML={{
                      __html: prevDrugRep(drug, selectedName),
                    }}
                  />
                </div>
              ))}
              <div className="text-gray-600 text-sm">
                {group.用法レコード.用法名称} {daysTimesDisp(group)}
              </div>
            </div>
          </div>
        ))}
      </div>
      <div className="mt-1.5 flex items-center gap-1.5">
        <AppLink onClick={doSelectAll}>全選択</AppLink>
        <AppLink onClick={doUnselectAll}>全解除</AppLink>
        <AppButton size="sm" onClick={doEnter}>
          追加
        </AppButton>
        <AppButton size="sm" variant="outline" onClick={onCancel}>
          キャンセル
        </AppButton>
      </div>
    </div>
  );
}
