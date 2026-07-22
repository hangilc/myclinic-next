"use client";

import { CircleCheck, CircleX } from "lucide-react";
import { toZenkaku } from "@/lib/zenkaku";
import { daysTimesDisp } from "@/lib/denshi-shohou/disp/disp-util";
import type { PrescInfoData } from "@/lib/denshi-shohou/presc-info";
import DrugDisp from "./DrugDisp";

interface CurrentPrescProps {
  data: PrescInfoData;
  at: string;
  onDrugSelect: (groupIndex: number, drugIndex: number) => void;
  onUsageAndTimesSelect: (groupIndex: number) => void;
  onGroupSelect: (groupIndex: number) => void;
  showValid?: boolean;
  showKasanInfo?: boolean;
  onAddDrug: (groupIndex: number) => void;
  onDrugReorder: (groupIndex: number) => void;
}

export default function CurrentPresc({
  data,
  at,
  onDrugSelect,
  onUsageAndTimesSelect,
  onGroupSelect,
  showValid,
  showKasanInfo,
  onAddDrug,
  onDrugReorder,
}: CurrentPrescProps) {
  return (
    <div>
      {data.RP剤情報グループ.map((group, groupIndex) => (
        <div
          key={groupIndex}
          className="grid grid-cols-[auto_1fr] p-0.5 mb-1.5"
        >
          <div
            className="cursor-pointer"
            onClick={() => onGroupSelect(groupIndex)}
          >
            {toZenkaku((groupIndex + 1).toString())}）
          </div>
          <div className="grid grid-cols-[auto_1fr]">
            {group.薬品情報グループ.map((drug, drugIndex) => {
              const isLast = drugIndex === group.薬品情報グループ.length - 1;
              return (
                <div
                  key={drugIndex}
                  className="contents cursor-pointer"
                  onClick={() => onDrugSelect(groupIndex, drugIndex)}
                >
                  <span>
                    {showValid && (
                      drug.薬品レコード.薬品コード !== ""
                        ? <CircleCheck size={16} color="green" />
                        : <CircleX size={16} color="red" />
                    )}
                  </span>
                  <div
                    className="cursor-pointer"
                    onClick={(e) => {
                      e.stopPropagation();
                      onDrugSelect(groupIndex, drugIndex);
                    }}
                  >
                    <DrugDisp
                      drug={drug}
                      group={group}
                      at={at}
                      isLast={isLast}
                      groupSize={group.薬品情報グループ.length}
                      showKasanInfo={!!showKasanInfo}
                      onAddDrug={() => onAddDrug(groupIndex)}
                      onDrugReorder={() => onDrugReorder(groupIndex)}
                    />
                  </div>
                </div>
              );
            })}
            <span>
              {showValid && (
                group.用法レコード.用法コード !== ""
                  ? <CircleCheck size={16} color="green" />
                  : <CircleX size={16} color="red" />
              )}
            </span>
            <div
              className="cursor-pointer"
              onClick={() => onUsageAndTimesSelect(groupIndex)}
            >
              {group.用法レコード.用法名称}{" "}
              {daysTimesDisp(group)}
              {group.用法補足レコード?.map((rec, i) => (
                <div key={i}>{rec.用法補足情報}</div>
              ))}
            </div>
          </div>
        </div>
      ))}
    </div>
  );
}
