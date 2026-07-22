"use client";

import { toZenkaku } from "@/lib/zenkaku";
import { drugDisp, daysTimesDisp } from "@/lib/denshi-shohou/disp/disp-util";
import type { RP剤情報, 薬品情報 } from "@/lib/denshi-shohou/presc-info";
import AppLink from "@/components/ui-app/AppLink";

interface SelectDrugFormProps {
  groups: RP剤情報[];
  selectedGroups: Set<number>;
  selectedDrugs: Map<number, Set<number>>;
  onSelectionChange: (
    groups: Set<number>,
    drugs: Map<number, Set<number>>
  ) => void;
}

export default function SelectDrugForm({
  groups,
  selectedGroups,
  selectedDrugs,
  onSelectionChange,
}: SelectDrugFormProps) {
  function isGroupSelected(gi: number): boolean {
    return selectedGroups.has(gi);
  }

  function isDrugSelected(gi: number, di: number): boolean {
    return selectedDrugs.get(gi)?.has(di) ?? false;
  }

  function handleGroupChange(gi: number, checked: boolean) {
    const newGroups = new Set(selectedGroups);
    const newDrugs = new Map(
      [...selectedDrugs].map(([k, v]) => [k, new Set(v)])
    );
    if (checked) {
      newGroups.add(gi);
      const drugSet = new Set<number>();
      groups[gi].薬品情報グループ.forEach((_, di) => drugSet.add(di));
      newDrugs.set(gi, drugSet);
    } else {
      newGroups.delete(gi);
      newDrugs.set(gi, new Set());
    }
    onSelectionChange(newGroups, newDrugs);
  }

  function handleDrugChange(gi: number, di: number, checked: boolean) {
    const newGroups = new Set(selectedGroups);
    const newDrugs = new Map(
      [...selectedDrugs].map(([k, v]) => [k, new Set(v)])
    );
    const drugSet = newDrugs.get(gi) ?? new Set<number>();
    if (checked) {
      drugSet.add(di);
      newGroups.add(gi);
    } else {
      drugSet.delete(di);
      if ([...drugSet].length === 0) {
        newGroups.delete(gi);
      }
    }
    newDrugs.set(gi, drugSet);
    onSelectionChange(newGroups, newDrugs);
  }

  function doSelectAll() {
    const newGroups = new Set<number>();
    const newDrugs = new Map<number, Set<number>>();
    groups.forEach((group, gi) => {
      newGroups.add(gi);
      const drugSet = new Set<number>();
      group.薬品情報グループ.forEach((_, di) => drugSet.add(di));
      newDrugs.set(gi, drugSet);
    });
    onSelectionChange(newGroups, newDrugs);
  }

  function doUnselectAll() {
    onSelectionChange(new Set(), new Map());
  }

  return (
    <div>
      <div className="grid grid-cols-[auto_1fr] gap-x-1 gap-y-0.5">
        {groups.map((group, gi) => (
          <div key={gi} className="contents">
            <div>
              <input
                type="checkbox"
                checked={isGroupSelected(gi)}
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
                      checked={isDrugSelected(gi, di)}
                      onChange={(e) =>
                        handleDrugChange(gi, di, e.target.checked)
                      }
                    />
                  )}
                  {drugDisp(drug)}
                </div>
              ))}
              <div className="text-gray-600 text-sm">
                {group.用法レコード.用法名称} {daysTimesDisp(group)}
              </div>
            </div>
          </div>
        ))}
      </div>
      <div className="mt-2.5 flex gap-2.5">
        <AppLink onClick={doSelectAll}>全選択</AppLink>
        <AppLink onClick={doUnselectAll}>全解除</AppLink>
      </div>
    </div>
  );
}
