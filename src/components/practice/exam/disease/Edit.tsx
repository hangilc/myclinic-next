"use client";

import { useState } from "react";
import type { DiseaseData } from "@/lib/models/disease-data";
import { DateWrapper } from "@/lib/date-wrapper";
import { nameToGengouForce } from "@/lib/wareki";
import { useDiseaseState, useDiseaseDispatch } from "./disease-state";
import EditForm from "./EditForm";

const SMALLEST_POSTFIX_CODE = 8000;
const ZERO_DATE = "0000-00-00";

const EndReasonMap: Record<string, string> = {
  N: "継続",
  C: "治癒",
  S: "中止",
  D: "死亡",
};

function diseaseFullName(data: DiseaseData): string {
  const pres: string[] = [];
  const posts: string[] = [];
  for (const adj of data.adjList) {
    if (adj.shuushokugoMaster.shuushokugocode < SMALLEST_POSTFIX_CODE) {
      pres.push(adj.shuushokugoMaster.name);
    } else {
      posts.push(adj.shuushokugoMaster.name);
    }
  }
  return pres.join("") + data.byoumeiMaster.name + posts.join("");
}

function dateRep(dateStr: string): string {
  const dw = DateWrapper.from(dateStr);
  const gengou = nameToGengouForce(dw.getGengou());
  return `${gengou.alpha[0]}${dw.getNen()}.${dw.getMonth()}.${dw.getDay()}`;
}

function hasEndDate(data: DiseaseData): boolean {
  const d = data.disease.endDate;
  return d !== "" && d !== ZERO_DATE;
}

function endReasonLabel(code: string): string {
  return EndReasonMap[code] ?? code;
}

function formatAux(data: DiseaseData): string {
  const reasonLabel = endReasonLabel(data.disease.endReasonStore);
  const start = dateRep(data.disease.startDate);
  let end = "";
  if (hasEndDate(data)) {
    end = ` - ${dateRep(data.disease.endDate)}`;
  }
  return `${reasonLabel}、${start}${end}`;
}

export default function Edit() {
  const { allDiseases, editTarget } = useDiseaseState();
  const dispatch = useDiseaseDispatch();
  const [selected, setSelected] = useState<DiseaseData | null>(editTarget);

  function handleDelete(diseaseId: number) {
    void dispatch({ type: "remove-disease", diseaseId });
    setSelected(null);
  }

  async function handleUpdate(updated: DiseaseData) {
    await dispatch({ type: "update-disease", disease: updated });
    setSelected(null);
    await dispatch({ type: "set-mode", mode: "current" });
  }

  return (
    <div>
      {selected == null ? (
        <div className="text-sm">（病名未選択）</div>
      ) : (
        <EditForm
          data={selected}
          onEnter={handleUpdate}
          onDelete={handleDelete}
          onCancel={() => setSelected(null)}
        />
      )}
      <div className="mt-2.5 border border-gray-600 rounded-sm overflow-hidden">
        <div className="text-[13px] max-h-[10em] overflow-y-auto p-2.5">
          {allDiseases.map((data) => (
            <div
              key={data.disease.diseaseId}
              className="cursor-pointer select-none"
              onClick={() => setSelected(data)}
            >
              <span className={hasEndDate(data) ? "text-[green]" : "text-[red]"}>
                {diseaseFullName(data)}
              </span>
              <span>({formatAux(data)})</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
