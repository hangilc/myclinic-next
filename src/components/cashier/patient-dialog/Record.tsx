"use client";

import type { VisitEx } from "@/lib/models/visit-ex";
import { VisitExWrapper } from "@/lib/wrappers/visit-ex-wrapper";
import { formatPayment } from "@/components/practice/exam/record/RecordPayment";
import { conductKindToCode, conductKindRep } from "@/lib/models/conduct-kind";

function formatVisitedAt(value: string): string {
  if (!value) return "";
  const d = new Date(value);
  const y = d.getFullYear();
  const m = d.getMonth() + 1;
  const day = d.getDate();
  const h = d.getHours().toString().padStart(2, "0");
  const min = d.getMinutes().toString().padStart(2, "0");
  return `${y}年${m}月${day}日 ${h}:${min}`;
}

interface RecordProps {
  visit: VisitEx;
}

export default function Record({ visit }: RecordProps) {
  const hokenRep = VisitExWrapper.fromModel(visit).hokenRep();

  return (
    <div className="mb-3">
      <div className="bg-gray-100 px-2 py-1 font-bold mb-1">
        {formatVisitedAt(visit.visitedAt)}
      </div>
      <div className="flex gap-2">
        <div className="flex-[0_0_49%]">
          {visit.texts.map((text) => (
            <div key={text.textId} className="whitespace-pre-wrap text-sm">
              {text.content}
            </div>
          ))}
        </div>
        <div className="flex-[0_0_49%]">
          <div className="text-sm">{hokenRep}</div>
          {visit.shinryouList.map((s) => (
            <div key={s.shinryouId} className="text-sm">
              {s.master.name}
            </div>
          ))}
          {visit.drugs.length > 0 && (
            <div className="text-sm font-bold">処方）</div>
          )}
          {visit.drugs.map((drug, i) => (
            <div key={drug.drugId} className="text-sm">
              {i + 1}) {drug.master.name} {drug.amount}{drug.master.unit}
            </div>
          ))}
          {visit.conducts.length > 0 && (
            <div className="text-sm font-bold">処置</div>
          )}
          {visit.conducts.map((conduct) => (
            <div key={conduct.conductId} className="text-sm">
              <div>[{conductKindRep(conductKindToCode(conduct.kind))}]</div>
              {conduct.gazouLabel && <div>{conduct.gazouLabel}</div>}
              {conduct.shinryouList.map((s) => (
                <div key={s.conductShinryouId}>* {s.master.name}</div>
              ))}
              {conduct.drugs.map((d) => (
                <div key={d.conductDrugId}>
                  * {d.master.name} {d.amount}{d.master.unit}
                </div>
              ))}
              {conduct.kizaiList.map((k) => (
                <div key={k.conductKizaiId}>
                  * {k.master.name} {k.amount}{k.master.unit}
                </div>
              ))}
            </div>
          ))}
          <div className="text-sm">{formatPayment(visit.chargeOption)}</div>
        </div>
      </div>
    </div>
  );
}
