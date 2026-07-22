"use client";

import type { VisitEx } from "@/lib/models/visit-ex";
import ShinryouItem from "@/components/practice/exam/record/shinryou/ShinryouItem";

interface RecordShinryouListProps {
  visit: VisitEx;
}

export default function RecordShinryouList({ visit }: RecordShinryouListProps) {
  const sortedShinryouList = [...visit.shinryouList].sort(
    (a, b) => a.shinryoucode - b.shinryoucode
  );

  return (
    <div className="flex flex-col leading-tight">
      {sortedShinryouList.map((item) => (
        <ShinryouItem key={item.shinryouId} shinryou={item}/>
      ))}
    </div>
  );
}
