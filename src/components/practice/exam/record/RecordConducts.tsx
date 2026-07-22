"use client";

import type { VisitEx } from "@/lib/models/visit-ex";
import RecordConductItem from "./RecordConductItem";

interface RecordConductsProps {
  visit: VisitEx;
}

export default function RecordConducts({ visit }: RecordConductsProps) {
  return (
    <div className="flex flex-col leading-tight">
      {visit.conducts.map((conduct) => (
        <RecordConductItem key={conduct.conductId} conduct={conduct} visit={visit} />
      ))}
    </div>
  );
}
