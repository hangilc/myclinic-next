"use client";

import { useEffect, useRef, useState } from "react";
import {
  countVisitByPatient,
  getVisitEx,
  listVisitIdByPatientReverse,
} from "@/lib/api";
import { DateWrapper } from "@/lib/date-wrapper";
import type { Patient } from "@/lib/models/patient";
import type { Text as VisitText } from "@/lib/models/text";
import type { VisitEx } from "@/lib/models/visit-ex";
import { TextWrapper } from "@/lib/wrappers/text-wrapper";
import { DrugExWrapper } from "@/lib/wrappers/drug-ex-wrapper";
import { toZenkaku } from "@/lib/zenkaku";
import { renderPresc } from "@/lib/denshi-shohou/presc-renderer";
import AppLink from "@/components/ui-app/AppLink";

const ITEMS_PER_PAGE = 10;

export default function VisitsView({ patient }: { patient: Patient | null }) {
  const [visits, setVisits] = useState<VisitEx[]>([]);
  const [currentPage, setCurrentPage] = useState(0);
  const [totalPages, setTotalPages] = useState(0);
  const lowerNavRef = useRef<HTMLDivElement | null>(null);
  const firstLoadRef = useRef(true);

  useEffect(() => {
    firstLoadRef.current = true;
    if (patient == null) {
      setVisits([]);
      setTotalPages(0);
      setCurrentPage(0);
      return;
    }
    let cancelled = false;
    (async () => {
      const nVisits = await countVisitByPatient(patient.patientId);
      if (cancelled) return;
      const pages =
        nVisits <= 0 ? 0 : Math.floor((nVisits + ITEMS_PER_PAGE - 1) / ITEMS_PER_PAGE);
      setTotalPages(pages);
      setCurrentPage(0);
    })();
    return () => {
      cancelled = true;
    };
  }, [patient]);

  useEffect(() => {
    if (patient == null || totalPages === 0) {
      setVisits([]);
      return;
    }
    if (currentPage < 0 || currentPage >= totalPages) return;
    let cancelled = false;
    (async () => {
      const visitIds = await listVisitIdByPatientReverse(
        patient.patientId,
        currentPage * ITEMS_PER_PAGE,
        ITEMS_PER_PAGE
      );
      const entries = await Promise.all(
        visitIds.map((visitId) => getVisitEx(visitId))
      );
      if (cancelled) return;
      setVisits(entries);
      if (firstLoadRef.current) {
        firstLoadRef.current = false;
      } else {
        requestAnimationFrame(() => {
          lowerNavRef.current?.scrollIntoView({ behavior: "auto", block: "end" });
        });
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [patient, currentPage, totalPages]);

  function renderTextContent(t: VisitText): string {
    const memo = TextWrapper.fromModel(t).getMemo();
    if (memo && memo.kind === "shohou") {
      return renderPresc(memo.shohou.RP剤情報グループ);
    }
    return t.content === "" ? "（空白）" : t.content;
  }

  function titleRep(visitedAt: string): string {
    const d = DateWrapper.from(visitedAt);
    return `${d.getGengou()}${d.getNen()}年${d.getMonth()}月${d.getDay()}日`;
  }

  function gotoPage(page: number) {
    if (page >= 0 && page < totalPages) {
      setCurrentPage(page);
    }
  }

  const nav = (attachRef: boolean) => (
    <div
      className="flex items-center gap-2 text-sm"
      ref={attachRef ? lowerNavRef : undefined}
    >
      <AppLink href="#" onClick={(e) => { e.preventDefault(); gotoPage(0); }}>最初</AppLink>
      <AppLink href="#" onClick={(e) => { e.preventDefault(); gotoPage(currentPage - 1); }}>前へ</AppLink>
      <span>{currentPage + 1} / {totalPages}</span>
      <AppLink href="#" onClick={(e) => { e.preventDefault(); gotoPage(currentPage + 1); }}>次へ</AppLink>
      <AppLink href="#" onClick={(e) => { e.preventDefault(); gotoPage(totalPages - 1); }}>最後</AppLink>
    </div>
  );

  return (
    <div className="flex flex-col gap-2">
      {totalPages > 1 && nav(false)}
      {visits.map((visit) => (
        <div key={visit.visitId}>
          <div className="bg-[lightgreen] px-1 py-0.5 text-sm">
            {titleRep(visit.visitedAt)}
          </div>
          {visit.texts.map((t) => (
            <div
              key={t.textId}
              className="px-2.5 py-1 text-[14px] whitespace-pre-wrap"
            >
              {renderTextContent(t)}
            </div>
          ))}
          {visit.drugs.length > 0 && (
            <div className="px-2.5 py-1 text-[14px]">
              <div>院内処方</div>
              {visit.drugs.map((drug, index) => (
                <div key={drug.drugId} className="grid grid-cols-[auto_1fr]">
                  <div>{toZenkaku(`${index + 1})`)}</div>
                  <div>{DrugExWrapper.fromModel(drug).rep()}</div>
                </div>
              ))}
            </div>
          )}
        </div>
      ))}
      {totalPages > 1 && nav(true)}
    </div>
  );
}
