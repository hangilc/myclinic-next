"use client";

import { toZenkaku } from "@/lib/zenkaku";
import { daysTimesDisp } from "@/lib/denshi-shohou/disp/disp-util";
import type { RP剤情報 } from "@/lib/denshi-shohou/presc-info";
import { prevDrugRep } from "./helpers";

interface PrevSearchRepProps {
  groups: RP剤情報[];
  selectedName?: string;
  onClickGroup: (groupIndex: number) => void;
  onClickDrug: (groupIndex: number, drugIndex: number) => void;
}

export default function PrevSearchRep({
  groups,
  selectedName,
  onClickGroup,
  onClickDrug,
}: PrevSearchRepProps) {
  return (
    <div className="grid grid-cols-[auto_1fr] gap-x-1 gap-y-0.5">
      {groups.map((group, gi) => (
        <div key={gi} className="contents">
          <div className="cursor-pointer" onClick={() => onClickGroup(gi)}>
            {toZenkaku(`${gi + 1})`)}
          </div>
          <div>
            {group.薬品情報グループ.map((drug, di) => (
              <div
                key={di}
                className="cursor-pointer"
                onClick={() => onClickDrug(gi, di)}
              >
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
  );
}
