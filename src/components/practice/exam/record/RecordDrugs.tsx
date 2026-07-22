"use client";

import type { VisitEx } from "@/lib/models/visit-ex";
import { DrugExWrapper } from "@/lib/wrappers/drug-ex-wrapper";
import { toZenkaku } from "@/lib/zenkaku";

interface RecordDrugsProps {
  visit: VisitEx;
}

export default function RecordDrugs({ visit }: RecordDrugsProps) {
  return (
    <div className="flex flex-col gap-1">
      {visit.drugs.map((drug, index) => (
        <div key={drug.drugId} className="grid grid-cols-[auto_1fr]">
          <div>{toZenkaku(`${index + 1})`)}</div>
          <div>{DrugExWrapper.fromModel(drug).rep()}</div>
        </div>
      ))}
    </div>
  );
}
