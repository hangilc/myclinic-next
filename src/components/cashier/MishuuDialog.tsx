"use client";

import { useEffect, useRef, useState } from "react";
import {
  searchPatient,
  listMishuuForPatient,
  listWqueue,
  enterWqueue,
  updateWqueue,
} from "@/lib/api";
import type { Patient } from "@/lib/models/patient";
import type { Visit } from "@/lib/models/visit";
import AppCheckbox from "@/components/ui-app/AppCheckbox";
import AppDialog from "@/components/ui-app/AppDialog";
import AppButton from "@/components/ui-app/AppButton";
import AppInput from "@/components/ui-app/AppInput";

interface MishuuDialogProps {
  isOpen: boolean;
  onClose: () => void;
}

type ViewState =
  | { kind: "search" }
  | { kind: "exec"; patient: Patient; items: [Visit, number][] };

function formatVisitDate(visitedAt: string): string {
  if (!visitedAt) return "";
  const d = new Date(visitedAt);
  const y = d.getFullYear();
  const m = d.getMonth() + 1;
  const day = d.getDate();
  return `${y}年${m}月${day}日`;
}

export default function MishuuDialog({ isOpen, onClose }: MishuuDialogProps) {
  const [view, setView] = useState<ViewState>({ kind: "search" });
  const [searchText, setSearchText] = useState("");
  const [searchResults, setSearchResults] = useState<Patient[]>([]);
  const [selectedPatientId, setSelectedPatientId] = useState<number | null>(null);
  const [lastSearchedText, setLastSearchedText] = useState("");
  const [selectedVisitIds, setSelectedVisitIds] = useState<number[]>([]);
  const listRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (selectedPatientId === null) {
      return;
    }
    const index = searchResults.findIndex(
      (p) => p.patientId === selectedPatientId
    );
    if (index === -1) {
      return;
    }
    const el = listRef.current?.children[index] as HTMLElement | undefined;
    el?.scrollIntoView({ block: "nearest" });
  }, [selectedPatientId, searchResults]);

  function moveSelection(delta: number) {
    if (searchResults.length === 0) {
      return;
    }
    const currentIndex = searchResults.findIndex(
      (p) => p.patientId === selectedPatientId
    );
    let nextIndex: number;
    if (currentIndex === -1) {
      nextIndex = delta > 0 ? 0 : searchResults.length - 1;
    } else {
      nextIndex = Math.min(
        searchResults.length - 1,
        Math.max(0, currentIndex + delta)
      );
    }
    setSelectedPatientId(searchResults[nextIndex].patientId);
  }

  async function doSearch() {
    const text = searchText.trim();
    if (!text) return;
    const patients = await searchPatient(text);
    setSearchResults(patients);
    setSelectedPatientId(patients[0]?.patientId ?? null);
    setLastSearchedText(text);
  }

  async function doSelectPatient(patient: Patient) {
    const items = await listMishuuForPatient(patient.patientId, 10);
    const mapped: [Visit, number][] = items.map(([v, c]) => [v, c.charge]);
    setSelectedVisitIds(mapped.map(([v]) => v.visitId));
    setView({ kind: "exec", patient, items: mapped });
  }

  async function doEnter() {
    if (view.kind !== "exec") return;
    const wqList = await listWqueue();
    const inWqueue = (visitId: number) =>
      wqList.some((wq) => wq.visitId === visitId);
    const WaitCashier = 2;
    await Promise.all(
      selectedVisitIds.map((visitId) => {
        const wq = { visitId, waitState: WaitCashier };
        return inWqueue(visitId)
          ? updateWqueue(wq)
          : enterWqueue(wq);
      })
    );
    onClose();
  }

  function toggleVisitId(visitId: number) {
    setSelectedVisitIds((prev) =>
      prev.includes(visitId)
        ? prev.filter((id) => id !== visitId)
        : [...prev, visitId]
    );
  }

  return (
    <AppDialog
      open={isOpen}
      onClose={onClose}
      title={view.kind === "search" ? "未収処理（検索）" : "未収処理"}
      className="max-w-sm text-lg leading-[1.4]"
      onKeyDown={(event) => {
        if (view.kind !== "search") {
          return;
        }
        if (event.key === "ArrowDown") {
          event.preventDefault();
          moveSelection(1);
        } else if (event.key === "ArrowUp") {
          event.preventDefault();
          moveSelection(-1);
        }
      }}
      footer={
        <>
          {view.kind === "search" && (
            <AppButton
              size="sm"
              variant={selectedPatientId !== null ? "primary" : "default"}
              disabled={selectedPatientId === null}
              onClick={() => {
                const p = searchResults.find((p) => p.patientId === selectedPatientId);
                if (p) void doSelectPatient(p);
              }}
            >
              選択
            </AppButton>
          )}
          {view.kind === "exec" && (
            <>
              <AppButton
                size="sm"
                onClick={() => void doEnter()}
                disabled={selectedVisitIds.length === 0}
              >
                会計に加える
              </AppButton>
              <AppButton
                size="sm"
                variant="outline"
                onClick={() => {
                  setView({ kind: "search" });
                  setSearchResults([]);
                  setSearchText("");
                  setSelectedPatientId(null);
                }}
              >
                検索に戻る
              </AppButton>
            </>
          )}
          <AppButton size="sm" variant="outline" onClick={onClose}>
            閉じる
          </AppButton>
        </>
      }
    >
      {view.kind === "search" ? (
        <div className="flex flex-col gap-2">
          <div>患者検索</div>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (
                selectedPatientId !== null &&
                searchText.trim() === lastSearchedText
              ) {
                const p = searchResults.find((p) => p.patientId === selectedPatientId);
                if (p) {
                  void doSelectPatient(p);
                  return;
                }
              }
              void doSearch();
            }}
          >
            <div className="flex items-center gap-2">
              <AppInput
                size="sm"
                className="flex-1"
                value={searchText}
                onChange={(e) => setSearchText(e.target.value)}
                autoFocus
              />
              <AppButton type="submit" size="sm">
                検索
              </AppButton>
            </div>
          </form>
          <div
            ref={listRef}
            className="border border-gray-300 rounded-md p-2 min-h-20 max-h-[150px] overflow-y-auto"
          >
            {searchResults.map((p) => (
              <div
                key={p.patientId}
                className={`px-1 cursor-pointer hover:bg-gray-100 ${
                  p.patientId === selectedPatientId ? "bg-gray-200" : ""
                }`}
                onClick={() => setSelectedPatientId(p.patientId)}
                onDoubleClick={() => void doSelectPatient(p)}
              >
                ({String(p.patientId).padStart(4, "0")}){" "}
                {p.lastName}{p.firstName}
              </div>
            ))}
          </div>
        </div>
      ) : (
        <div className="flex flex-col gap-2">
          <div>
            ({view.patient.patientId}){" "}
            {view.patient.lastName}{view.patient.firstName}
          </div>
          <div>
            {view.items.map(([visit, charge]) => (
              <div key={visit.visitId} className="flex items-center gap-2">
                <AppCheckbox
                  checked={selectedVisitIds.includes(visit.visitId)}
                  onCheckedChange={() => toggleVisitId(visit.visitId)}
                >
                  {formatVisitDate(visit.visitedAt)}{" "}
                  {charge.toLocaleString()}円
                </AppCheckbox>
              </div>
            ))}
          </div>
        </div>
      )}
    </AppDialog>
  );
}
