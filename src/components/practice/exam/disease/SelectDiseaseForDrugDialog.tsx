"use client";

import { useEffect, useRef, useState } from "react";
import type { DiseaseData } from "@/lib/models/disease-data";
import type { DrugDisease } from "@/lib/drug-disease";
import { useDiseaseState } from "./disease-state";
import { diseaseFullName } from "./disease-util";
import { cn } from "@/lib/utils";
import AppDialog from "@/components/ui-app/AppDialog";
import AppButton from "@/components/ui-app/AppButton";
import AppInput from "@/components/ui-app/AppInput";

const smallestPostfixCode = 8000;

interface Props {
  isOpen: boolean;
  onClose: () => void;
  drugName: string;
  onEnter: (dd: DrugDisease) => Promise<void> | void;
}

function buildFixFromDisease(d: DiseaseData) {
  const pre: string[] = [];
  const post: string[] = [];
  for (const adj of d.adjList) {
    if (adj.shuushokugoMaster.shuushokugocode < smallestPostfixCode) {
      pre.push(adj.shuushokugoMaster.name);
    } else {
      post.push(adj.shuushokugoMaster.name);
    }
  }
  return { pre, name: d.byoumeiMaster.name, post };
}

export default function SelectDiseaseForDrugDialog({
  isOpen,
  onClose,
  drugName,
  onEnter,
}: Props) {
  const { currentDiseases } = useDiseaseState();
  const [drugNameInput, setDrugNameInput] = useState(drugName);
  const [selected, setSelected] = useState<DiseaseData | null>(null);
  const listRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!selected) {
      return;
    }
    const index = currentDiseases.findIndex(
      (d) => d.disease.diseaseId === selected.disease.diseaseId
    );
    if (index === -1) {
      return;
    }
    const el = listRef.current?.children[index] as HTMLElement | undefined;
    el?.scrollIntoView({ block: "nearest" });
  }, [selected, currentDiseases]);

  function doSelect(d: DiseaseData) {
    setSelected(d);
  }

  function moveSelection(delta: number) {
    if (currentDiseases.length === 0) {
      return;
    }
    const currentIndex = currentDiseases.findIndex(
      (d) => d.disease.diseaseId === selected?.disease.diseaseId
    );
    let nextIndex: number;
    if (currentIndex === -1) {
      nextIndex = delta > 0 ? 0 : currentDiseases.length - 1;
    } else {
      nextIndex = Math.min(
        currentDiseases.length - 1,
        Math.max(0, currentIndex + delta)
      );
    }
    setSelected(currentDiseases[nextIndex]);
  }

  async function doEnter() {
    const dn = drugNameInput.trim();
    if (!dn) {
      alert("薬剤名が空白です。");
      return;
    }
    if (!selected) {
      alert("傷病名が選択されていません。");
      return;
    }
    const dd: DrugDisease = {
      drugName: dn,
      diseaseName: diseaseFullName(selected),
      fix: buildFixFromDisease(selected),
    };
    onClose();
    await onEnter(dd);
  }

  return (
    <AppDialog
      open={isOpen}
      onClose={onClose}
      dismissible={false}
      title="病名選択"
      className="max-w-[340px]"
      onKeyDown={(event) => {
        if (event.key === "ArrowDown") {
          event.preventDefault();
          moveSelection(1);
        } else if (event.key === "ArrowUp") {
          event.preventDefault();
          moveSelection(-1);
        }
      }}
    >
      <div className="flex flex-col gap-1.5">
        <div className="flex items-center gap-2">
          <div className="text-sm shrink-0">薬剤名：</div>
          <AppInput
            size="sm"
            value={drugNameInput}
            onChange={(e) => setDrugNameInput(e.target.value)}
          />
        </div>
        <div className="flex items-center gap-2">
          <div className="text-sm shrink-0">傷病名：</div>
          <div className="text-sm">
            {selected ? diseaseFullName(selected) : "（未選択）"}
          </div>
        </div>
        <div className="flex items-center gap-2">
          <AppButton size="sm" onClick={() => void doEnter()}>入力</AppButton>
        </div>
        <div
          ref={listRef}
          className="border-t border-[#ccc] pt-1 max-h-[260px] overflow-y-auto"
        >
          {currentDiseases.length === 0 && (
            <div className="text-sm text-[#666]">
              （現行病名がありません）
            </div>
          )}
          {currentDiseases.map((d) => {
            const isSel = selected?.disease.diseaseId === d.disease.diseaseId;
            return (
              <div
                key={d.disease.diseaseId}
                className={cn(
                  "text-sm px-1 py-0.5 cursor-pointer hover:bg-[#ddd]",
                  isSel && "bg-gray-200"
                )}
                onClick={() => doSelect(d)}
              >
                {diseaseFullName(d)}
              </div>
            );
          })}
        </div>
      </div>
    </AppDialog>
  );
}
