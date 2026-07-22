"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import type { Patient } from "@/lib/models/patient";
import { Shahokokuho } from "@/lib/models/shahokokuho";
import { Koukikourei } from "@/lib/models/koukikourei";
import { Roujin } from "@/lib/models/roujin";
import { Kouhi } from "@/lib/models/kouhi";
import { listAllHoken } from "@/lib/api";
import { DateWrapper } from "@/lib/date-wrapper";

export type Hoken =
  | { kind: "shahokokuho"; value: Shahokokuho }
  | { kind: "koukikourei"; value: Koukikourei }
  | { kind: "roujin"; value: Roujin }
  | { kind: "kouhi"; value: Kouhi };

export interface PatientDialogState {
  patient: Patient;
  validHokenList: Hoken[];
  allHokenList: Hoken[];
}

export type PatientDialogAction =
  | { type: "set-patient"; patient: Patient }
  | { type: "update-shahokokuho"; shahokokuho: Shahokokuho }
  | { type: "update-koukikourei"; koukikourei: Koukikourei }
  | { type: "update-roujin"; roujin: Roujin }
  | { type: "update-kouhi"; kouhi: Kouhi }
  | { type: "delete-shahokokuho"; shahokokuhoId: number }
  | { type: "delete-koukikourei"; koukikoureiId: number }
  | { type: "delete-roujin"; roujinId: number }
  | { type: "delete-kouhi"; kouhiId: number };

export function isHokenValidAt(hoken: Hoken, sqlDate: string): boolean {
  const v = hoken.value;
  if (v.validFrom > sqlDate) return false;
  if (v.validUpto !== "0000-00-00" && v.validUpto < sqlDate) return false;
  return true;
}

function recomputeValidHokenList(allHokenList: Hoken[]): Hoken[] {
  const today = DateWrapper.today().asSqlDate();
  return allHokenList.filter((h) => isHokenValidAt(h, today));
}

function upsertHoken(allHokenList: Hoken[], updated: Hoken): Hoken[] {
  const index = allHokenList.findIndex((h) => sameHoken(h, updated));
  if (index < 0) {
    return [...allHokenList, updated];
  }
  const next = allHokenList.slice();
  next[index] = updated;
  return next;
}

function removeHoken(
  allHokenList: Hoken[],
  kind: Hoken["kind"],
  id: number,
): Hoken[] {
  return allHokenList.filter((h) => !(h.kind === kind && hokenId(h) === id));
}

function sameHoken(a: Hoken, b: Hoken): boolean {
  if (a.kind !== b.kind) return false;
  return hokenId(a) === hokenId(b);
}

function hokenId(h: Hoken): number {
  switch (h.kind) {
    case "shahokokuho":
      return h.value.shahokokuhoId;
    case "koukikourei":
      return h.value.koukikoureiId;
    case "roujin":
      return h.value.roujinId;
    case "kouhi":
      return h.value.kouhiId;
  }
}

function withHokenLists(
  state: PatientDialogState,
  allHokenList: Hoken[],
): PatientDialogState {
  return {
    ...state,
    allHokenList,
    validHokenList: recomputeValidHokenList(allHokenList),
  };
}

export async function patientDialogAction(
  state: PatientDialogState,
  action: PatientDialogAction,
): Promise<PatientDialogState> {
  switch (action.type) {
    case "set-patient": {
      return { ...state, patient: action.patient };
    }
    case "update-shahokokuho": {
      return withHokenLists(
        state,
        upsertHoken(state.allHokenList, {
          kind: "shahokokuho",
          value: action.shahokokuho,
        }),
      );
    }
    case "update-koukikourei": {
      return withHokenLists(
        state,
        upsertHoken(state.allHokenList, {
          kind: "koukikourei",
          value: action.koukikourei,
        }),
      );
    }
    case "update-roujin": {
      return withHokenLists(
        state,
        upsertHoken(state.allHokenList, {
          kind: "roujin",
          value: action.roujin,
        }),
      );
    }
    case "update-kouhi": {
      return withHokenLists(
        state,
        upsertHoken(state.allHokenList, {
          kind: "kouhi",
          value: action.kouhi,
        }),
      );
    }
    case "delete-shahokokuho": {
      return withHokenLists(
        state,
        removeHoken(state.allHokenList, "shahokokuho", action.shahokokuhoId),
      );
    }
    case "delete-koukikourei": {
      return withHokenLists(
        state,
        removeHoken(state.allHokenList, "koukikourei", action.koukikoureiId),
      );
    }
    case "delete-roujin": {
      return withHokenLists(
        state,
        removeHoken(state.allHokenList, "roujin", action.roujinId),
      );
    }
    case "delete-kouhi": {
      return withHokenLists(
        state,
        removeHoken(state.allHokenList, "kouhi", action.kouhiId),
      );
    }
    default: {
      return state;
    }
  }
}

// React context

export type PatientDialogDispatch = (
  action: PatientDialogAction,
) => Promise<void>;

const PatientDialogStateContext = createContext<PatientDialogState | null>(
  null,
);
const PatientDialogDispatchContext = createContext<PatientDialogDispatch>(
  () => Promise.resolve(),
);

export function usePatientDialogState(): PatientDialogState {
  const ctx = useContext(PatientDialogStateContext);
  if (!ctx) {
    throw new Error(
      "usePatientDialogState must be used within a PatientDialogProvider",
    );
  }
  return ctx;
}

export function usePatientDialogDispatch(): PatientDialogDispatch {
  return useContext(PatientDialogDispatchContext);
}

interface PatientDialogProviderProps {
  initialPatient: Patient;
  onPatientChanged?: () => void;
  children: ReactNode;
}

export function PatientDialogProvider({
  initialPatient,
  onPatientChanged,
  children,
}: PatientDialogProviderProps) {
  const [state, setState] = useState<PatientDialogState>({
    patient: initialPatient,
    validHokenList: [],
    allHokenList: [],
  });
  const stateRef = useRef(state);
  stateRef.current = state;
  const onPatientChangedRef = useRef(onPatientChanged);
  onPatientChangedRef.current = onPatientChanged;

  // Sync from prop changes without firing onPatientChanged.
  useEffect(() => {
    if (initialPatient !== stateRef.current.patient) {
      const newState = { ...stateRef.current, patient: initialPatient };
      stateRef.current = newState;
      setState(newState);
    }
  }, [initialPatient]);

  // Initial load of hoken lists, and reload whenever the patient changes.
  useEffect(() => {
    let cancelled = false;
    void (async () => {
      const [shahoList, koukiList, roujinList, kouhiList] = await listAllHoken(
        state.patient.patientId,
      );
      if (cancelled) return;
      const allHokenList: Hoken[] = [
        ...shahoList.map((v) => ({ kind: "shahokokuho" as const, value: v })),
        ...koukiList.map((v) => ({ kind: "koukikourei" as const, value: v })),
        ...roujinList.map((v) => ({ kind: "roujin" as const, value: v })),
        ...kouhiList.map((v) => ({ kind: "kouhi" as const, value: v })),
      ];
      const newState = withHokenLists(stateRef.current, allHokenList);
      stateRef.current = newState;
      setState(newState);
    })();
    return () => {
      cancelled = true;
    };
  }, [state.patient.patientId]);

  const dispatch = useCallback(async (action: PatientDialogAction) => {
    const newState = await patientDialogAction(stateRef.current, action);
    stateRef.current = newState;
    setState(newState);
    if (action.type === "set-patient") {
      onPatientChangedRef.current?.();
    }
  }, []);

  return (
    <PatientDialogStateContext.Provider value={state}>
      <PatientDialogDispatchContext.Provider value={dispatch}>
        {children}
      </PatientDialogDispatchContext.Provider>
    </PatientDialogStateContext.Provider>
  );
}
