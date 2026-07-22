"use client";

import { DateWrapper } from "@/lib/date-wrapper";
import type { DiseaseData } from "@/lib/models/disease-data";
import {
  listCurrentDiseaseEx,
  listDiseaseEx,
  listDiseaseExActiveAt,
  getConfig,
} from "@/lib/api";
import {
  hasMatchingShinryouDiseases,
  parseShinryouDiseases,
  type Fix,
} from "@/lib/shinryou-disease";
import {
  hasMatchingDrugDisease,
  parseDrugDiseases,
  type DrugDiseaseFix,
} from "@/lib/drug-disease";
import { enterDiseaseByNames } from "@/lib/enter-disease-by-names";
import {
  createContext,
  useCallback,
  useContext,
  useRef,
  useState,
  type ReactNode,
} from "react";

type Mode = "current" | "add" | "tenki" | "edit" | "drugs" | "shinryou";

export interface ShinryouDiseaseWarning {
  name: string;
  fixes: Fix[];
}

export interface DrugDiseaseWarning {
  name: string;
  fixes: DrugDiseaseFix[];
}

export interface DiseaseState {
  patientId: number;
  mode: Mode;
  currentDiseases: DiseaseData[];
  // Diseases active as of `checkingDate` (the target visit's date). Used by the
  // shinryou/drug disease checks, which must reflect what was active on that
  // visit — not merely diseases that have never been ended.
  checkDiseases: DiseaseData[];
  allDiseases: DiseaseData[];
  editTarget: DiseaseData | null;
  shinryouNames: string[];
  drugNames: string[];
  checkingDate: string | null;
  shinryouWithoutMatchingDisease: ShinryouDiseaseWarning[];
  drugsWithoutMatchingDisease: DrugDiseaseWarning[];
}

export type DiseaseAction =
  | { type: "init"; patientId: number; shinryouNames: string[]; drugNames: string[]; checkingDate: string | null }
  | { type: "set-mode"; mode: Mode; editTarget?: DiseaseData | null }
  | { type: "reload-current" }
  | { type: "reload-all" }
  | { type: "update-disease"; disease: DiseaseData }
  | { type: "remove-disease"; diseaseId: number }
  | { type: "check-shinryou" }
  | { type: "check-drugs" }
  | { type: "add-shinryou-name"; name: string }
  | { type: "remove-shinryou-name"; name: string }
  | { type: "update-drug-names"; drugNames: string[] };

export const initialDiseaseState: DiseaseState = {
  patientId: 0,
  mode: "current",
  currentDiseases: [],
  checkDiseases: [],
  allDiseases: [],
  editTarget: null,
  shinryouNames: [],
  drugNames: [],
  checkingDate: null,
  shinryouWithoutMatchingDisease: [],
  drugsWithoutMatchingDisease: [],
};

// Loads the diseases active as of `checkingDate` (the target visit's date),
// used by the shinryou/drug checks. Returns [] when there is no patient or no
// checking date (in which case the checks short-circuit on empty inputs).
async function loadCheckDiseases(
  patientId: number,
  checkingDate: string | null
): Promise<DiseaseData[]> {
  if (patientId <= 0 || !checkingDate) return [];
  return listDiseaseExActiveAt(patientId, checkingDate);
}

async function runDrugCheck(
  diseases: DiseaseData[],
  drugNames: string[]
): Promise<DrugDiseaseWarning[]> {
  if (drugNames.length === 0) return [];
  const raw = await getConfig("drug-disease");
  const drugDiseases = parseDrugDiseases(raw);
  if (drugDiseases.length === 0) return [];

  // For drug-disease check, exclude diseases with の疑い
  const diseaseNames = diseases
    .filter((d) => !d.adjList.some((a) => a.shuushokugoMaster.name === "の疑い"))
    .map((d) => d.byoumeiMaster.name);

  const warnings: DrugDiseaseWarning[] = [];
  for (const drugName of drugNames) {
    const m = hasMatchingDrugDisease(drugName, diseaseNames, drugDiseases);
    if (m !== true) {
      warnings.push({ name: drugName, fixes: m });
    }
  }
  return warnings;
}

async function runShinryouCheck(
  diseases: DiseaseData[],
  shinryouNames: string[],
  patientId: number,
  checkingDate: string | null
): Promise<ShinryouDiseaseWarning[]> {
  if (shinryouNames.length === 0 || !checkingDate) return [];
  const raw = await getConfig("shinryou-disease");
  const shinryouDiseases = parseShinryouDiseases(raw);
  if (shinryouDiseases.length === 0) return [];

  const diseaseNames = diseases.map((d) => d.byoumeiMaster.name);
  const ctx = {
    enterDisease: async (diseaseName: string, adjNames: string[]) => {
      const result = await enterDiseaseByNames(
        patientId,
        checkingDate,
        diseaseName,
        adjNames
      );
      if (typeof result === "string") {
        alert(result);
        throw new Error(result);
      }
    },
  };

  const warnings: ShinryouDiseaseWarning[] = [];
  for (const shinryouName of shinryouNames) {
    const m = hasMatchingShinryouDiseases(
      shinryouName,
      diseaseNames,
      shinryouDiseases,
      ctx
    );
    if (m !== true) {
      warnings.push({ name: shinryouName, fixes: m });
    }
  }
  return warnings;
}

export async function diseaseAction(
  state: DiseaseState,
  action: DiseaseAction
): Promise<DiseaseState> {
  switch (action.type) {
    case "init": {
      const [currentDiseases, checkDiseases] = await Promise.all([
        action.patientId > 0 ? listCurrentDiseaseEx(action.patientId) : [],
        loadCheckDiseases(action.patientId, action.checkingDate),
      ]);
      const [shinryouWarnings, drugWarnings] = await Promise.all([
        runShinryouCheck(checkDiseases, action.shinryouNames, action.patientId, action.checkingDate),
        runDrugCheck(checkDiseases, action.drugNames),
      ]);
      return {
        ...initialDiseaseState,
        patientId: action.patientId,
        currentDiseases,
        checkDiseases,
        shinryouNames: action.shinryouNames,
        drugNames: action.drugNames,
        checkingDate: action.checkingDate,
        shinryouWithoutMatchingDisease: shinryouWarnings,
        drugsWithoutMatchingDisease: drugWarnings,
      };
    }
    case "set-mode": {
      let allDiseases = state.allDiseases;
      if (action.mode === "edit" && state.allDiseases.length === 0 && state.patientId > 0) {
        allDiseases = await listDiseaseEx(state.patientId);
      }
      return {
        ...state,
        mode: action.mode,
        editTarget: action.editTarget ?? null,
        allDiseases,
      };
    }
    case "reload-current": {
      const [currentDiseases, checkDiseases] = await Promise.all([
        state.patientId > 0 ? listCurrentDiseaseEx(state.patientId) : [],
        loadCheckDiseases(state.patientId, state.checkingDate),
      ]);
      const [shinryouWarnings, drugWarnings] = await Promise.all([
        runShinryouCheck(checkDiseases, state.shinryouNames, state.patientId, state.checkingDate),
        runDrugCheck(checkDiseases, state.drugNames),
      ]);
      return {
        ...state,
        currentDiseases,
        checkDiseases,
        shinryouWithoutMatchingDisease: shinryouWarnings,
        drugsWithoutMatchingDisease: drugWarnings,
      };
    }
    case "reload-all": {
      const [currentDiseases, allDiseases, checkDiseases] = state.patientId > 0
        ? await Promise.all([
            listCurrentDiseaseEx(state.patientId),
            listDiseaseEx(state.patientId),
            loadCheckDiseases(state.patientId, state.checkingDate),
          ])
        : [[], [], []];
      const [shinryouWarnings, drugWarnings] = await Promise.all([
        runShinryouCheck(checkDiseases, state.shinryouNames, state.patientId, state.checkingDate),
        runDrugCheck(checkDiseases, state.drugNames),
      ]);
      return {
        ...state,
        currentDiseases,
        allDiseases,
        checkDiseases,
        shinryouWithoutMatchingDisease: shinryouWarnings,
        drugsWithoutMatchingDisease: drugWarnings,
      };
    }
    case "update-disease": {
      const updated = action.disease;
      const id = updated.disease.diseaseId;
      return {
        ...state,
        currentDiseases: state.currentDiseases.map((d) =>
          d.disease.diseaseId === id ? updated : d
        ),
        checkDiseases: state.checkDiseases.map((d) =>
          d.disease.diseaseId === id ? updated : d
        ),
        allDiseases: state.allDiseases.map((d) =>
          d.disease.diseaseId === id ? updated : d
        ),
      };
    }
    case "remove-disease": {
      const id = action.diseaseId;
      return {
        ...state,
        currentDiseases: state.currentDiseases.filter(
          (d) => d.disease.diseaseId !== id
        ),
        checkDiseases: state.checkDiseases.filter(
          (d) => d.disease.diseaseId !== id
        ),
        allDiseases: state.allDiseases.filter(
          (d) => d.disease.diseaseId !== id
        ),
      };
    }
    case "check-shinryou": {
      const warnings = await runShinryouCheck(
        state.checkDiseases,
        state.shinryouNames,
        state.patientId,
        state.checkingDate
      );
      return { ...state, shinryouWithoutMatchingDisease: warnings };
    }
    case "check-drugs": {
      const warnings = await runDrugCheck(
        state.checkDiseases,
        state.drugNames
      );
      return { ...state, drugsWithoutMatchingDisease: warnings };
    }
    case "add-shinryou-name": {
      if (state.shinryouNames.includes(action.name)) return state;
      const shinryouNames = [...state.shinryouNames, action.name];
      const checkingDate = state.checkingDate ?? DateWrapper.fromDate(new Date()).asSqlDate();
      const warnings = await runShinryouCheck(
        state.checkDiseases,
        shinryouNames,
        state.patientId,
        checkingDate
      );
      return { ...state, shinryouNames, checkingDate, shinryouWithoutMatchingDisease: warnings };
    }
    case "remove-shinryou-name": {
      const idx = state.shinryouNames.indexOf(action.name);
      if (idx < 0) return state;
      const shinryouNames = [...state.shinryouNames];
      shinryouNames.splice(idx, 1);
      const warnings = await runShinryouCheck(
        state.checkDiseases,
        shinryouNames,
        state.patientId,
        state.checkingDate
      );
      return { ...state, shinryouNames, shinryouWithoutMatchingDisease: warnings };
    }
    case "update-drug-names": {
      if (
        action.drugNames.length === state.drugNames.length &&
        action.drugNames.every((n, i) => n === state.drugNames[i])
      ) {
        return state;
      }
      const checkingDate = state.checkingDate ?? DateWrapper.fromDate(new Date()).asSqlDate();
      const warnings = await runDrugCheck(
        state.checkDiseases,
        action.drugNames
      );
      return { ...state, drugNames: action.drugNames, checkingDate, drugsWithoutMatchingDisease: warnings };
    }
    default: {
      return state;
    }
  }
}

// React context

export type DiseaseDispatch = (action: DiseaseAction) => Promise<void>;

const DiseaseStateContext = createContext<DiseaseState>(initialDiseaseState);
const DiseaseDispatchContext = createContext<DiseaseDispatch>(() =>
  Promise.resolve()
);

export function useDiseaseState(): DiseaseState {
  return useContext(DiseaseStateContext);
}

export function useDiseaseDispatch(): DiseaseDispatch {
  return useContext(DiseaseDispatchContext);
}

export function DiseaseStateProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<DiseaseState>(initialDiseaseState);
  const stateRef = useRef(state);
  stateRef.current = state;

  const dispatch = useCallback(async (action: DiseaseAction) => {
    const newState = await diseaseAction(stateRef.current, action);
    stateRef.current = newState;
    setState(newState);
  }, []);

  return (
    <DiseaseStateContext.Provider value={state}>
      <DiseaseDispatchContext.Provider value={dispatch}>
        {children}
      </DiseaseDispatchContext.Provider>
    </DiseaseStateContext.Provider>
  );
}
