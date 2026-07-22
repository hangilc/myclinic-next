"use client";

import { useCallback, useEffect, useState } from "react";
import {
  useExamState,
  useExamDispatch,
} from "@/components/practice/exam/exam-state";
import { useAppModelEvent } from "@/lib/app-event/use-app-event";
import { checkForRcptVisits } from "@/components/practice/rcpt-check/check";
import { chargeSchema } from "@/lib/models/charge";
import { paymentSchema } from "@/lib/models/payment";
import { visitSchema, type Visit } from "@/lib/models/visit";
import { onshiSchema } from "@/lib/models/onshi";
import type { AppEventKind } from "@/lib/app-event/app-event";
import type { Charge } from "@/lib/models/charge";
import type { Payment } from "@/lib/models/payment";
import type { ConductShinryou } from "@/lib/models/conduct-shinryou";
import type { Shinryou } from "@/lib/models/shinryou";
import type { Onshi } from "@/lib/models/onshi";
import PatientInfoBox from "@/components/practice/exam/PatientInfoBox";
import Record from "@/components/practice/exam/record/Record";
import Disease from "@/components/practice/exam/disease/Disease";
import HeaderButtons from "@/components/practice/exam/HeaderButtons";
import VisitNav from "@/components/practice/exam/VisitNav";
import PatientMenu from "./PatientMenu";
import Appointments from "@/components/practice/exam/Appointments";
import PatientsByDateBox from "@/components/practice/exam/PatientsByDateBox";
import MishuuListBox from "@/components/practice/exam/MishuuListBox";
import LabResult from "@/components/practice/exam/lab-result/LabResult";
import Epoch from "@/components/practice/exam/Epoch";
import { DiseaseStateProvider } from "@/components/practice/exam/disease/disease-state";

export default function Exam() {
  const state = useExamState();
  const dispatch = useExamDispatch();
  const [showAppoints, setShowAppoints] = useState(false);
  const [showPatientsByDate, setShowPatientsByDate] = useState(false);
  const [showLabResult, setShowLabResult] = useState(false);

  const handleCharge = useCallback(
    (kind: AppEventKind, data: Charge) => {
      if (kind === "created" || kind === "updated") {
        const result = chargeSchema.safeParse(data);
        if (result.success) {
          void dispatch({ type: "update-charge", charge: result.data });
        }
      }
    },
    [dispatch]
  );

  const handlePayment = useCallback(
    (kind: AppEventKind, data: Payment) => {
      if (kind === "created") {
        const result = paymentSchema.safeParse(data);
        if (result.success) {
          void dispatch({ type: "update-payment", payment: result.data });
        }
      }
    },
    [dispatch]
  );

  const handleVisit = useCallback(
    (kind: AppEventKind, data: Visit) => {
      if (kind === "created") {
        const result = visitSchema.safeParse(data);
        if (result.success) {
          void dispatch({ type: "visit-created", visitId: result.data.visitId, patientId: result.data.patientId });
        }
      }
    },
    [dispatch]
  );

  const handleConductShinryou = useCallback(
    (_kind: AppEventKind, data: ConductShinryou) => {
      const visit = state.visits.find((v) =>
        v.conducts.some((c) => c.conductId === data.conductId)
      );
      if (visit) {
        void dispatch({ type: "reload-visit", visitId: visit.visitId });
      }
    },
    [state.visits, dispatch]
  );

  const handleShinryou = useCallback(
    (kind: AppEventKind, data: Shinryou) => {
      if (kind !== "created" && kind !== "deleted" && kind !== "updated") return;
      const visit = state.visits.find((v) => v.visitId === data.visitId);
      if (visit) {
        const visitId = visit.visitId;
        void (async () => {
          await dispatch({ type: "reload-visit", visitId });
          // 診療行為（処方箋料など）の変更で請求チェックを再実行し、
          // rcptErrors を最新化する（reload-visit はエラーをクリアするため）。
          const errors = await checkForRcptVisits([visitId]);
          await dispatch({
            type: "update-rcpt-check",
            visitId,
            modifier: () => errors,
          });
        })();
      }
    },
    [state.visits, dispatch]
  );

  const handleOnshi = useCallback(
    (kind: AppEventKind, data: Onshi) => {
      if (kind !== "created" && kind !== "updated") return;
      const result = onshiSchema.safeParse(data);
      if (!result.success) return;
      void dispatch({ type: "set-onshi-confirmed", visitId: result.data.visitId });
    },
    [dispatch]
  );

  useAppModelEvent("visit", handleVisit);
  useAppModelEvent("charge", handleCharge);
  useAppModelEvent("payment", handlePayment);
  useAppModelEvent("conductShinryou", handleConductShinryou);
  useAppModelEvent("shinryou", handleShinryou);
  useAppModelEvent("onshi", handleOnshi);

  useEffect(() => {
    if (state.currentPatient) {
      const p = state.currentPatient;
      document.title = `(${p.patientId}) ${p.lastName}${p.firstName}`;
    } else {
      document.title = "診察";
    }
  }, [state.currentPatient]);

  return (
    <div className="flex items-start gap-3 flex-wrap">
      <div className="flex-1 min-w-70">
        <div className="flex flex-col gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <HeaderButtons
              onShowAppoints={() => setShowAppoints(true)}
              onShowPatientsByDate={() => setShowPatientsByDate(true)}
              onToggleLabResult={() => setShowLabResult((v) => !v)}
            />
          </div>
          {state.currentPatient ? (
            <div className="flex flex-col gap-2">
              <PatientInfoBox patient={state.currentPatient} />
              <PatientMenu patientId={state.currentPatient.patientId} />
              <div className="flex flex-col gap-1">
                {state.totalVisits > 0 ? (
                  <VisitNav
                    visitCount={state.totalVisits}
                    visitPageSize={state.visitsPerPage}
                    visitPage={state.currentPage}
                    onPageChange={(page) => {
                      void dispatch({ type: "set-page", page });
                      window.scrollTo(0, 0);
                    }}
                  />
                ) : null}
                {state.visits.length > 0 ? (
                  <div className="flex flex-col gap-2">
                    {state.visits.map((visit) => (
                      <Record key={visit.visitId} visit={visit} />
                    ))}
                  </div>
                ) : null}
                {state.totalVisits > 0 ? (
                  <VisitNav
                    visitCount={state.totalVisits}
                    visitPageSize={state.visitsPerPage}
                    visitPage={state.currentPage}
                    onPageChange={(page) => {
                      void dispatch({ type: "set-page", page });
                      window.scrollTo(0, 0);
                    }}
                  />
                ) : null}
              </div>
            </div>
          ) : null}
        </div>
      </div>

      <div className="shrink-0 grow-0 basis-60 w-60 min-w-60">
        <div className="flex flex-col gap-3">
          {state.currentPatient ? (
            <DiseaseStateProvider>
              <Disease />
            </DiseaseStateProvider>
          ) : null}
          <MishuuListBox />
          {showAppoints ? (
            <Appointments
              isVisible={showAppoints}
              onClose={() => setShowAppoints(false)}
            />
          ) : null}
          {showPatientsByDate ? (
            <PatientsByDateBox onClose={() => setShowPatientsByDate(false)} />
          ) : null}
          {showLabResult ? (
            <LabResult onClose={() => setShowLabResult(false)} />
          ) : null}
          {state.currentPatient ? <Epoch /> : null}
        </div>
      </div>
    </div>
  );
}
