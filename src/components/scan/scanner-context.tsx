"use client";

import { createContext, useCallback, useContext, useRef, useState } from "react";

enum ScannerState {
  Available,
  Busy,
}

interface ScannerContextValue {
  scannerProbed: (deviceId: string) => void;
  getScanner: (deviceId: string) => boolean;
  releaseScanner: (deviceId: string) => void;
  isScannerAvailable: (deviceId: string) => boolean;
}

const ScannerContext = createContext<ScannerContextValue | null>(null);

export function ScannerProvider({ children }: { children: React.ReactNode }) {
  const usageRef = useRef<Record<string, ScannerState>>({});
  const [, setTick] = useState(0);
  const bump = useCallback(() => setTick((t) => t + 1), []);

  const scannerProbed = useCallback((deviceId: string) => {
    if (!(deviceId in usageRef.current)) {
      usageRef.current[deviceId] = ScannerState.Available;
      bump();
    }
  }, [bump]);

  const getScanner = useCallback((deviceId: string): boolean => {
    if (usageRef.current[deviceId] === ScannerState.Available) {
      usageRef.current[deviceId] = ScannerState.Busy;
      bump();
      return true;
    }
    return false;
  }, [bump]);

  const releaseScanner = useCallback((deviceId: string) => {
    usageRef.current[deviceId] = ScannerState.Available;
    bump();
  }, [bump]);

  const isScannerAvailable = useCallback((deviceId: string): boolean => {
    return usageRef.current[deviceId] === ScannerState.Available;
  }, []);

  return (
    <ScannerContext.Provider
      value={{ scannerProbed, getScanner, releaseScanner, isScannerAvailable }}
    >
      {children}
    </ScannerContext.Provider>
  );
}

export function useScannerContext(): ScannerContextValue {
  const ctx = useContext(ScannerContext);
  if (!ctx) throw new Error("useScannerContext must be used within ScannerProvider");
  return ctx;
}
