"use client";

import {
  createContext,
  useCallback,
  useContext,
  useRef,
  useState,
  type ReactNode,
} from "react";
import type { Visit } from "@/lib/models/visit";
import type { WqueueFull } from "@/lib/models/wqueue-full";

export interface WqTableState {
  items: WqueueFull[];
  cashierVisit: Visit | null;
}

export type WqTableAction =
  | { type: "set-items"; items: WqueueFull[] }
  | { type: "delete-visit"; visitId: number }
  | { type: "open-cashier"; visit: Visit }
  | { type: "close-cashier" };

export const initialWqTableState: WqTableState = {
  items: [],
  cashierVisit: null,
};

export async function wqTableAction(
  state: WqTableState,
  action: WqTableAction,
): Promise<WqTableState> {
  switch (action.type) {
    case "set-items": {
      return { ...state, items: action.items };
    }
    case "delete-visit": {
      return {
        ...state,
        items: state.items.filter(
          (item) => item.visit.visitId !== action.visitId,
        ),
      };
    }
    case "open-cashier": {
      return { ...state, cashierVisit: action.visit };
    }
    case "close-cashier": {
      return { ...state, cashierVisit: null };
    }
    default: {
      return state;
    }
  }
}

// React context

export type WqTableDispatch = (action: WqTableAction) => Promise<void>;

const WqTableStateContext = createContext<WqTableState>(initialWqTableState);
const WqTableDispatchContext = createContext<WqTableDispatch>(() =>
  Promise.resolve(),
);

export function useWqTableState(): WqTableState {
  return useContext(WqTableStateContext);
}

export function useWqTableDispatch(): WqTableDispatch {
  return useContext(WqTableDispatchContext);
}

export function WqTableProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<WqTableState>(initialWqTableState);
  const stateRef = useRef(state);
  stateRef.current = state;

  const dispatch = useCallback(async (action: WqTableAction) => {
    const newState = await wqTableAction(stateRef.current, action);
    stateRef.current = newState;
    setState(newState);
  }, []);

  return (
    <WqTableStateContext.Provider value={state}>
      <WqTableDispatchContext.Provider value={dispatch}>
        {children}
      </WqTableDispatchContext.Provider>
    </WqTableStateContext.Provider>
  );
}
