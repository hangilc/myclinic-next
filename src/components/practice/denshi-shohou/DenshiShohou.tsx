"use client";

import { useState } from "react";
import { getClinicInfo } from "@/lib/api";
import { ClinicInfoWrapper } from "@/lib/wrappers/clinic-info-wrapper";
import { DateWrapper } from "@/lib/date-wrapper";
import { searchPrescribed, prescStatus, unregisterPresc } from "@/lib/denshi-shohou/presc-api";
import type { StatusResult, UnregisterResult } from "@/lib/denshi-shohou/shohou-interface";
import SearchPrescribedResult from "./SearchPrescribedResult";
import PrescStatusResult from "./PrescStatusResult";
import UnregisterPrescResult from "./UnregisterPrescResult";
import AppButton from "@/components/ui-app/AppButton";
import AppInput from "@/components/ui-app/AppInput";

type Workarea =
  | { type: "search-prescribed"; raw: string; kikancode: string }
  | { type: "presc-status-input" }
  | { type: "presc-status"; prescriptionId: string; status: StatusResult }
  | { type: "unregister-input" }
  | { type: "unregister"; prescriptionId: string; result: UnregisterResult };

export default function DenshiShohou() {
  const [workarea, setWorkarea] = useState<Workarea | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [prescIdInput, setPrescIdInput] = useState("");

  async function doSearchPrescribed() {
    setError(null);
    setWorkarea(null);
    try {
      const clinicInfo = await getClinicInfo();
      const kikancode = new ClinicInfoWrapper(clinicInfo).getShohouKikancode();
      const endDate = DateWrapper.from(new Date());
      const startDate = endDate.incMonth(-3);
      const res = await searchPrescribed(
        kikancode,
        startDate.asOnshiDate() + "000000",
        endDate.asOnshiDate() + "000000",
      );
      setWorkarea({ type: "search-prescribed", raw: res, kikancode });
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    }
  }

  function showPrescStatusInput() {
    setError(null);
    setPrescIdInput("");
    setWorkarea({ type: "presc-status-input" });
  }

  async function doPrescStatus() {
    if (!prescIdInput) return;
    setError(null);
    try {
      const clinicInfo = await getClinicInfo();
      const kikancode = new ClinicInfoWrapper(clinicInfo).getShohouKikancode();
      const status = await prescStatus(kikancode, prescIdInput);
      setWorkarea({ type: "presc-status", prescriptionId: prescIdInput, status });
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    }
  }

  function showUnregisterInput() {
    setError(null);
    setPrescIdInput("");
    setWorkarea({ type: "unregister-input" });
  }

  async function doUnregister() {
    if (!prescIdInput) return;
    setError(null);
    try {
      const clinicInfo = await getClinicInfo();
      const kikancode = new ClinicInfoWrapper(clinicInfo).getShohouKikancode();
      const result = await unregisterPresc(kikancode, prescIdInput);
      setWorkarea({ type: "unregister", prescriptionId: prescIdInput, result });
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    }
  }

  const showInput = workarea?.type === "presc-status-input" || workarea?.type === "unregister-input";
  const inputLabel = workarea?.type === "presc-status-input" ? "処方状態照会" : "処方取消";
  const inputAction = workarea?.type === "presc-status-input" ? doPrescStatus : doUnregister;

  const activeCommand =
    workarea?.type === "search-prescribed" ? "search-prescribed"
    : workarea?.type === "presc-status-input" || workarea?.type === "presc-status" ? "presc-status"
    : workarea?.type === "unregister-input" || workarea?.type === "unregister" ? "unregister"
    : null;

  function btnProps(command: string) {
    const active = activeCommand === command;
    return {
      size: "sm" as const,
      variant: (active ? "primary" : "outline") as "primary" | "outline",
      className: active ? undefined : "border-gray-400",
    };
  }

  return (
    <div>
      <div className="flex items-center gap-2 mb-3">
        <AppButton
          {...btnProps("search-prescribed")}
          onClick={() => void doSearchPrescribed()}
        >
          調剤検索
        </AppButton>
        <AppButton
          {...btnProps("presc-status")}
          onClick={showPrescStatusInput}
        >
          処方状態
        </AppButton>
        <AppButton
          {...btnProps("unregister")}
          onClick={showUnregisterInput}
        >
          処方取消
        </AppButton>
      </div>
      {error && <div className="text-[#e53e3e] text-sm">{error}</div>}
      {showInput && (
        <div className="flex items-center gap-2 mt-2">
          <div className="text-sm shrink-0">{inputLabel} PrescriptionId:</div>
          <AppInput
            size="sm"
            className="w-[26em]"
            value={prescIdInput}
            onChange={(e) => setPrescIdInput(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") void inputAction();
            }}
            autoFocus
          />
          <AppButton size="sm" onClick={() => void inputAction()}>
            {workarea?.type === "presc-status-input" ? "検索" : "取消"}
          </AppButton>
        </div>
      )}
      {workarea?.type === "search-prescribed" && (
        <SearchPrescribedResult raw={workarea.raw} kikancode={workarea.kikancode} />
      )}
      {workarea?.type === "presc-status" && (
        <PrescStatusResult prescriptionId={workarea.prescriptionId} status={workarea.status} />
      )}
      {workarea?.type === "unregister" && (
        <UnregisterPrescResult prescriptionId={workarea.prescriptionId} result={workarea.result} />
      )}
    </div>
  );
}
