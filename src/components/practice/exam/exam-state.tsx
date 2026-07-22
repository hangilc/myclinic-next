"use client";

import { Patient } from "@/lib/models/patient";
import { Text } from "@/lib/models/text";
import { VisitEx } from "@/lib/models/visit-ex";
import type { Charge } from "@/lib/models/charge";
import type { Payment } from "@/lib/models/payment";
import {
  getPatient,
  getVisitEx,
  countVisitByPatient,
  listVisitEx,
  changeWqueueState,
  enterChargeValue,
  finishCashier,
  findWqueue,
  enterWqueue,
} from "@/lib/api";
import { DateWrapper } from "@/lib/date-wrapper";
import {
  createContext,
  useCallback,
  useContext,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { produce } from "immer";
import { RcptVisitError } from "../rcpt-check/check";

export type VisitRecord = VisitEx & {
  rcptErrors: RcptVisitError[];
};

function initWithVisitEx(visit: VisitEx): VisitRecord {
  return { ...visit, rcptErrors: [] };
}

export interface ExamState {
  currentPatient: Patient | null;
  currentVisitId: number;
  tempVisitId: number;
  totalVisits: number;
  currentPage: number;
  visitsPerPage: number;
  visits: VisitRecord[];
  newPrescPrintedMap: Record<number, boolean>;
  onshiConfirmedVisitIds: Set<number>;
  kensaData: { patientId: number; text: string } | null;
  mishuuList: VisitEx[];
}

export type ExamAction =
  | { type: "start-patient"; patientId: number; visitId: number }
  | { type: "end-patient"; charge: number | undefined; mishuu?: boolean }
  | { type: "reload-visit"; visitId: number }
  | { type: "reload-all-visits" }
  | { type: "remove-visit"; visitId: number }
  | { type: "append-text"; text: Text }
  | { type: "update-text"; visitId: number; text: Text }
  | { type: "set-temp-visit-id"; tempVisitId: number }
  | { type: "set-page"; page: number }
  | { type: "update-current-patient"; patient: Patient }
  | { type: "add-to-new-presc"; textId: number }
  | { type: "set-new-presc-printed"; textId: number; printed: boolean }
  | { type: "remove-from-new-presc"; textId: number }
  | { type: "update-charge"; charge: Charge }
  | { type: "update-payment"; payment: Payment }
  | { type: "visit-created"; visitId: number; patientId: number }
  | { type: "set-kensa-data"; data: { patientId: number; text: string } | null }
  | { type: "add-to-mishuu-list"; visit: VisitEx }
  | { type: "clear-mishuu-list" }
  | { type: "set-onshi-confirmed"; visitId: number }
  | {
      type: "update-rcpt-check";
      visitId: number;
      modifier: (prev: RcptVisitError[]) => RcptVisitError[];
    };

export const initialExamState: ExamState = {
  currentPatient: null,
  currentVisitId: 0,
  tempVisitId: 0,
  totalVisits: 0,
  currentPage: 0,
  visitsPerPage: 10,
  visits: [],
  newPrescPrintedMap: {},
  onshiConfirmedVisitIds: new Set(),
  kensaData: null,
  mishuuList: [],
};

export function getTargetVisitId(state: ExamState): number {
  if (state.currentVisitId !== 0) return state.currentVisitId;
  return state.tempVisitId;
}

export async function examAction(
  state: ExamState,
  action: ExamAction,
): Promise<ExamState> {
  switch (action.type) {
    case "start-patient": {
      if (state.currentVisitId !== 0) {
        // Previous visit may already have left the wqueue (e.g. moved to
        // cashier or finished externally); skip the state change in that case.
        const prevWq = await findWqueue(state.currentVisitId);
        if (prevWq != null) {
          await changeWqueueState(state.currentVisitId, 4); // WaitReExam
        }
      }
      if (action.visitId !== 0) {
        await changeWqueueState(action.visitId, 1); // InExam
      }
      const patient = await getPatient(action.patientId);
      const [totalVisits, visits] = await Promise.all([
        countVisitByPatient(action.patientId),
        listVisitEx(action.patientId, 0, state.visitsPerPage),
      ]);
      const recVisits: VisitRecord[] = visits.map(initWithVisitEx);
      return {
        ...state,
        currentPatient: patient,
        currentVisitId: action.visitId,
        tempVisitId: 0,
        totalVisits,
        currentPage: 0,
        visits: recVisits,
        mishuuList: [],
      };
    }
    case "end-patient": {
      const visitId = state.currentVisitId;
      let newPrescPrintedMap: Record<number, boolean> = {
        ...state.newPrescPrintedMap,
      };
      if (visitId !== 0 && action.charge !== undefined) {
        await enterChargeValue(visitId, action.charge);
        if (action.mishuu) {
          await finishCashier({
            visitId,
            amount: 0,
            paytime: DateWrapper.fromDate(new Date()).asSqlDateTime(),
          });
        } else {
          const wqueue = await findWqueue(visitId);
          if (wqueue == null) {
            await enterWqueue({ visitId, waitState: 2 }); // WaitCashier
          } else {
            await changeWqueueState(visitId, 2); // WaitCashier
          }
        }
        {
          const visit = state.visits.find((v) => v.visitId === visitId);
          if (visit) {
            for (const text of visit.texts) {
              delete newPrescPrintedMap[text.textId];
            }
          }
        }
      } else if (visitId !== 0) {
        await changeWqueueState(visitId, 4); // WaitReExam
      }
      return { ...initialExamState, newPrescPrintedMap };
    }
    case "reload-visit": {
      try {
        const visit: VisitRecord = initWithVisitEx(
          await getVisitEx(action.visitId),
        );
        return {
          ...state,
          visits: state.visits.map((v) =>
            v.visitId === action.visitId ? visit : v,
          ),
        };
      } catch {
        return examAction(state, { type: "reload-all-visits" });
      }
    }
    case "reload-all-visits": {
      if (!state.currentPatient) return { ...state, visits: [] };
      const offset = state.currentPage * state.visitsPerPage;
      const visits: VisitRecord[] = (
        await listVisitEx(
          state.currentPatient.patientId,
          offset,
          state.visitsPerPage,
        )
      ).map(initWithVisitEx);
      return { ...state, visits };
    }
    case "remove-visit": {
      return {
        ...state,
        visits: state.visits.filter((v) => v.visitId !== action.visitId),
        mishuuList: state.mishuuList.filter(
          (v) => v.visitId !== action.visitId,
        ),
        currentVisitId:
          state.currentVisitId === action.visitId ? 0 : state.currentVisitId,
        tempVisitId:
          state.tempVisitId === action.visitId ? 0 : state.tempVisitId,
      };
    }
    case "append-text": {
      return produce(state, (draft) => {
        const visit = draft.visits.find(
          (v) => v.visitId === action.text.visitId,
        );
        if (visit) {
          visit.texts.push(action.text);
        }
      });
    }
    case "update-text": {
      return {
        ...state,
        visits: state.visits.map((visit) =>
          visit.visitId === action.visitId
            ? {
                ...visit,
                texts: visit.texts.map((t) =>
                  t.textId === action.text.textId ? action.text : t,
                ),
              }
            : visit,
        ),
      };
    }
    case "set-temp-visit-id": {
      return { ...state, tempVisitId: action.tempVisitId };
    }
    case "set-page": {
      if (!state.currentPatient) return state;
      const offset = action.page * state.visitsPerPage;
      const visits: VisitRecord[] = (
        await listVisitEx(
          state.currentPatient.patientId,
          offset,
          state.visitsPerPage,
        )
      ).map(initWithVisitEx);
      return { ...state, currentPage: action.page, visits };
    }
    case "update-current-patient": {
      return { ...state, currentPatient: action.patient };
    }
    case "add-to-new-presc": {
      const next = { ...state.newPrescPrintedMap, [action.textId]: false };
      return { ...state, newPrescPrintedMap: next };
    }
    case "set-new-presc-printed": {
      const next = {
        ...state.newPrescPrintedMap,
        [action.textId]: action.printed,
      };
      return { ...state, newPrescPrintedMap: next };
    }
    case "remove-from-new-presc": {
      const next = { ...state.newPrescPrintedMap };
      delete next[action.textId];
      return { ...state, newPrescPrintedMap: next };
    }
    case "update-charge": {
      const { charge } = action;
      const index = state.visits.findIndex((v) => v.visitId === charge.visitId);
      if (index < 0) return state;
      return {
        ...state,
        visits: state.visits.map((v) =>
          v.visitId === charge.visitId ? { ...v, chargeOption: charge } : v,
        ),
        mishuuList: state.mishuuList.map((v) =>
          v.visitId === charge.visitId ? { ...v, chargeOption: charge } : v,
        ),
      };
    }
    case "update-payment": {
      const { payment } = action;
      const index = state.visits.findIndex(
        (v) => v.visitId === payment.visitId,
      );
      if (index < 0) return state;
      return {
        ...state,
        visits: state.visits.map((v) =>
          v.visitId === payment.visitId ? { ...v, lastPayment: payment } : v,
        ),
      };
    }
    case "visit-created": {
      if (!state.currentPatient) return state;
      if (state.currentPatient.patientId !== action.patientId) return state;
      const newTotalVisits = state.totalVisits + 1;
      let newCurrentVisitId = state.currentVisitId;
      if (state.currentVisitId === 0 && state.tempVisitId === 0) {
        newCurrentVisitId = action.visitId;
        await changeWqueueState(action.visitId, 1); // InExam
      }
      const visits: VisitRecord[] = (
        await listVisitEx(
          state.currentPatient.patientId,
          state.currentPage * state.visitsPerPage,
          state.visitsPerPage,
        )
      ).map(initWithVisitEx);
      return {
        ...state,
        currentVisitId: newCurrentVisitId,
        totalVisits: newTotalVisits,
        visits,
      };
    }
    case "set-onshi-confirmed": {
      const next = new Set(state.onshiConfirmedVisitIds);
      next.add(action.visitId);
      return { ...state, onshiConfirmedVisitIds: next };
    }
    case "set-kensa-data": {
      return { ...state, kensaData: action.data };
    }
    case "add-to-mishuu-list": {
      if (state.mishuuList.some((v) => v.visitId === action.visit.visitId)) {
        return state;
      }
      return { ...state, mishuuList: [...state.mishuuList, action.visit] };
    }
    case "clear-mishuu-list": {
      return { ...state, mishuuList: [] };
    }
    default: {
      return state;
    }
    case "update-rcpt-check": {
      const visitId = action.visitId;
      return {
        ...state,
        visits: state.visits.map((v) =>
          v.visitId === visitId
            ? { ...v, rcptErrors: action.modifier(v.rcptErrors) }
            : v,
        ),
      };
    }
  }
}

// React context

export type ExamDispatch = (action: ExamAction) => Promise<void>;

const ExamStateContext = createContext<ExamState>(initialExamState);
const ExamDispatchContext = createContext<ExamDispatch>(() =>
  Promise.resolve(),
);

export function useExamState(): ExamState {
  return useContext(ExamStateContext);
}

export function useExamDispatch(): ExamDispatch {
  return useContext(ExamDispatchContext);
}

export function ExamStateProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<ExamState>(initialExamState);
  const stateRef = useRef(state);
  stateRef.current = state;
  // Serialize dispatches. examAction reads stateRef.current at the start but
  // commits the result only after an await, so two actions dispatched in the
  // same tick (e.g. the two payment events from paying multiple 未収 visits at
  // once) would both read the pre-update state and the last write would clobber
  // the first. Chaining each action after the previous one guarantees every
  // action sees the latest state.
  const queueRef = useRef<Promise<void>>(Promise.resolve());

  const dispatch = useCallback((action: ExamAction): Promise<void> => {
    const run = queueRef.current.then(async () => {
      const newState = await examAction(stateRef.current, action);
      stateRef.current = newState;
      setState(newState);
    });
    // Keep the queue alive even if this action rejects, while still surfacing
    // the rejection to the caller's own try/catch.
    queueRef.current = run.then(
      () => {},
      () => {},
    );
    return run;
  }, []);

  return (
    <ExamStateContext.Provider value={state}>
      <ExamDispatchContext.Provider value={dispatch}>
        {children}
      </ExamDispatchContext.Provider>
    </ExamStateContext.Provider>
  );
}
