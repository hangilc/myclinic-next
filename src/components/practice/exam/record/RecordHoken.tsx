"use client";

import { useEffect, useMemo, useState } from "react";
import type { VisitEx } from "@/lib/models/visit-ex";
import type { Visit } from "@/lib/models/visit";
import type { Shahokokuho } from "@/lib/models/shahokokuho";
import type { Koukikourei } from "@/lib/models/koukikourei";
import type { Kouhi } from "@/lib/models/kouhi";
import {
  batchProbeOnshi,
  listAvailableKouhi,
  listAvailableKoukikourei,
  listAvailableShahokokuho,
  updateHokenIds
} from "@/lib/api";
import { useExamDispatch, useExamState } from "@/components/practice/exam/exam-state";
import { VisitExWrapper } from "@/lib/wrappers/visit-ex-wrapper";
import HokenChoiceDialog from "@/components/practice/exam/record/hoken/HokenChoiceDialog";

interface RecordHokenProps {
  visit: VisitEx;
}

function OnshiIcon({ confirmed }: { confirmed: boolean }) {
  if (confirmed) {
    return (
      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
        <path stroke="green" d="M9 12.75L11.25 15 15 9.75M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
      </svg>
    );
  } else {
    return (
      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
        <path stroke="red" d="M9.75 9.75l4.5 4.5m0-4.5l-4.5 4.5M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
      </svg>
    );
  }
}

export default function RecordHoken({ visit }: RecordHokenProps) {
  const dispatch = useExamDispatch();
  const examState = useExamState();
  const hokenRep = VisitExWrapper.fromModel(visit).hokenRep();
  const [isOpen, setIsOpen] = useState(false);
  const [shahokokuhoList, setShahokokuhoList] = useState<Shahokokuho[]>([]);
  const [koukikoureiList, setKoukikoureiList] = useState<Koukikourei[]>([]);
  const [kouhiList, setKouhiList] = useState<Kouhi[]>([]);
  const [onshiConfirmed, setOnshiConfirmed] = useState<boolean | undefined>(undefined);

  const hasHoken = !!(visit.hoken.shahokokuho || visit.hoken.koukikourei);
  const stateConfirmed = examState.onshiConfirmedVisitIds.has(visit.visitId);

  useEffect(() => {
    if (!hasHoken) {
      setOnshiConfirmed(undefined);
      return;
    }
    if (stateConfirmed) {
      setOnshiConfirmed(true);
      return;
    }
    let cancelled = false;
    void batchProbeOnshi([visit.visitId]).then((confirmed) => {
      if (cancelled) {
        return;
      }
      setOnshiConfirmed(confirmed.includes(visit.visitId));
    });
    return () => {
      cancelled = true;
    };
  }, [visit.visitId, hasHoken, stateConfirmed]);

  const visitForDialog = useMemo(() => makeVisitFromVisitEx(visit), [visit]);
  const visitDate = useMemo(
    () => toDateParam(visit.visitedAt),
    [visit.visitedAt]
  );

  useEffect(() => {
    if (!isOpen) {
      return;
    }

    let cancelled = false;
    const patientId = visit.patient.patientId;
    const at = visitDate;

    void Promise.all([
      listAvailableShahokokuho(patientId, at),
      listAvailableKoukikourei(patientId, at),
      listAvailableKouhi(patientId, at)
    ])
      .then(([shahokokuho, koukikourei, kouhi]) => {
        if (cancelled) {
          return;
        }
        setShahokokuhoList(shahokokuho);
        setKoukikoureiList(koukikourei);
        setKouhiList(kouhi);
      })
      .catch(() => {
        if (cancelled) {
          return;
        }
        setShahokokuhoList([]);
        setKoukikoureiList([]);
        setKouhiList([]);
      });

    return () => {
      cancelled = true;
    };
  }, [isOpen, visit.patient.patientId, visitDate]);

  return (
    <>
      <div className="flex items-center gap-0.5 cursor-pointer select-none" onClick={() => setIsOpen(true)}>
        {hasHoken && onshiConfirmed !== undefined && (
          <OnshiIcon confirmed={onshiConfirmed} />
        )}
        <div>{hokenRep}</div>
      </div>
      <HokenChoiceDialog
        isOpen={isOpen}
        onClose={() => {
          setIsOpen(false);
          if (hasHoken) {
            void batchProbeOnshi([visit.visitId]).then((confirmed) => {
              setOnshiConfirmed(confirmed.includes(visit.visitId));
            });
          }
        }}
        visit={visitForDialog}
        shahokokuhoList={shahokokuhoList}
        koukikoureiList={koukikoureiList}
        kouhiList={kouhiList}
        visitDate={visitDate}
        onEnter={({ shahokokuhoId, koukikoureiId, kouhiIds }) => {
          void updateHokenIds(visit.visitId, {
            shahokokuhoId,
            koukikoureiId,
            roujinId: visitForDialog.roujinId,
            kouhi1Id: kouhiIds[0] ?? 0,
            kouhi2Id: kouhiIds[1] ?? 0,
            kouhi3Id: kouhiIds[2] ?? 0
          }).then(() => dispatch({ type: "reload-visit", visitId: visit.visitId }));
        }}
      />
    </>
  );
}

function makeVisitFromVisitEx(visit: VisitEx): Visit {
  const kouhiIds = visit.hoken.kouhiList?.map((item) => item.kouhiId) ?? [];
  return {
    visitId: visit.visitId,
    patientId: visit.patient.patientId,
    visitedAt: visit.visitedAt,
    shahokokuhoId: visit.hoken.shahokokuho?.shahokokuhoId ?? 0,
    roujinId: visit.hoken.roujin?.roujinId ?? 0,
    kouhi1Id: kouhiIds[0] ?? 0,
    kouhi2Id: kouhiIds[1] ?? 0,
    kouhi3Id: kouhiIds[2] ?? 0,
    koukikoureiId: visit.hoken.koukikourei?.koukikoureiId ?? 0,
    attributes: visit.attributes
  };
}

function toDateParam(value: string): string {
  const match = value.match(/^\d{4}-\d{2}-\d{2}/);
  if (match) {
    return match[0];
  }
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) {
    return value;
  }
  return new Intl.DateTimeFormat("sv-SE", {
    timeZone: "Asia/Tokyo",
    year: "numeric",
    month: "2-digit",
    day: "2-digit"
  }).format(date);
}
