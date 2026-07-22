"use client";

import { useEffect } from "react";
import type { Patient } from "@/lib/models/patient";
import { deleteVisitFromReception, listWqueueFull } from "@/lib/api";
import { subscribeAppEvent } from "@/lib/app-event/app-event-service";
import CashierDialog from "./CashierDialog";
import {
  WqTableProvider,
  useWqTableDispatch,
  useWqTableState,
} from "./wq-table-state";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import AppButton from "@/components/ui-app/AppButton";
import AppLink from "@/components/ui-app/AppLink";

const WaitCashier = 2;

function waitStateLabel(state: number): string {
  switch (state) {
    case 0: return "診待";
    case 1: return "診中";
    case 2: return "会待";
    case 3: return "薬待";
    case 4: return "再待";
    default: return `不明(${state})`;
  }
}

function sexRep(sex: string): string {
  return sex === "M" ? "男" : sex === "F" ? "女" : "??";
}

function calcAge(birthday: string): number {
  const today = new Date();
  const birth = new Date(birthday);
  let age = today.getFullYear() - birth.getFullYear();
  const m = today.getMonth() - birth.getMonth();
  if (m < 0 || (m === 0 && today.getDate() < birth.getDate())) {
    age--;
  }
  return age;
}

function formatBirthday(birthday: string): string {
  if (!birthday) return "";
  const [y, m, d] = birthday.split("-");
  return `${y}年${parseInt(m)}月${parseInt(d)}日`;
}

interface WqTableProps {
  onOpenPatient: (patient: Patient) => void;
}

export default function WqTable(props: WqTableProps) {
  return (
    <WqTableProvider>
      <WqTableContent {...props} />
    </WqTableProvider>
  );
}

function WqTableContent({ onOpenPatient }: WqTableProps) {
  const { items, cashierVisit } = useWqTableState();
  const dispatch = useWqTableDispatch();

  // Initial load + wqueue event subscription. wqueue.deleted is handled
  // incrementally via the delete-visit action; other wqueue kinds
  // (created/updated) refetch the full list to keep the data consistent.
  useEffect(() => {
    let cancelled = false;
    void (async () => {
      const fresh = await listWqueueFull();
      if (!cancelled) await dispatch({ type: "set-items", items: fresh });
    })();
    const unsub = subscribeAppEvent("wqueue", (kind, data) => {
      if (kind === "deleted") {
        void dispatch({ type: "delete-visit", visitId: data.visitId });
      } else {
        void (async () => {
          const fresh = await listWqueueFull();
          await dispatch({ type: "set-items", items: fresh });
        })();
      }
    });
    return () => {
      cancelled = true;
      unsub();
    };
  }, [dispatch]);

  async function handleDeleteVisit(visitId: number) {
    if (!confirm("この診察を削除しますか？")) return;
    try {
      await deleteVisitFromReception(visitId);
    } catch {
      alert("削除できませんでした。");
    }
  }

  async function handleRefresh() {
    const fresh = await listWqueueFull();
    await dispatch({ type: "set-items", items: fresh });
  }

  return (
    <>
      <div className="border border-gray-300 rounded-md p-3 my-3">
        <Table className="text-sm">
          <TableHeader>
            <TableRow>
              <TableHead className="w-16">状態</TableHead>
              <TableHead className="w-24 whitespace-nowrap">患者番号</TableHead>
              <TableHead className="w-32">氏名</TableHead>
              <TableHead className="w-40">よみ</TableHead>
              <TableHead className="w-12">性別</TableHead>
              <TableHead className="w-12">年齢</TableHead>
              <TableHead className="w-32">生年月日</TableHead>
              <TableHead>操作</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {items.map((item) => {
              const isWaitCashier = item.wqueue.waitState === WaitCashier;
              return (
                <TableRow
                  key={item.wqueue.visitId}
                  className={
                    isWaitCashier
                      ? "bg-[#fdd] hover:bg-[#fdd]"
                      : "even:bg-cyan-50/40"
                  }
                >
                  <TableCell>
                    <span
                      className={
                        isWaitCashier ? "font-bold text-[red]" : undefined
                      }
                    >
                      {waitStateLabel(item.wqueue.waitState)}
                    </span>
                  </TableCell>
                  <TableCell>{item.patient.patientId}</TableCell>
                  <TableCell className={isWaitCashier ? "font-bold" : undefined}>
                    {item.patient.lastName} {item.patient.firstName}
                  </TableCell>
                  <TableCell>
                    {item.patient.lastNameYomi} {item.patient.firstNameYomi}
                  </TableCell>
                  <TableCell>{sexRep(item.patient.sex)}</TableCell>
                  <TableCell>{calcAge(item.patient.birthday)}才</TableCell>
                  <TableCell>{formatBirthday(item.patient.birthday)}</TableCell>
                  <TableCell>
                    <div className="flex items-center gap-2">
                      {isWaitCashier && (
                        <AppButton
                          size="xs"
                          className="font-bold text-[#c00]"
                          style={{ animation: "mc-pulse 1s linear infinite" }}
                          onClick={() =>
                            void dispatch({ type: "open-cashier", visit: item.visit })
                          }
                        >
                          会計
                        </AppButton>
                      )}
                      <AppLink
                        className="text-sm"
                        onClick={() => onOpenPatient(item.patient)}
                      >
                        患者
                      </AppLink>
                      <AppLink
                        className="text-sm text-[#e53e3e]"
                        onClick={() => void handleDeleteVisit(item.visit.visitId)}
                      >
                        削除
                      </AppLink>
                    </div>
                  </TableCell>
                </TableRow>
              );
            })}
          </TableBody>
        </Table>
      </div>
      <AppButton size="sm" className="self-start" onClick={() => void handleRefresh()}>
        更新
      </AppButton>
      {cashierVisit && (
        <CashierDialog
          isOpen={true}
          visitId={cashierVisit.visitId}
          patientId={cashierVisit.patientId}
          onClose={() => void dispatch({ type: "close-cashier" })}
        />
      )}
    </>
  );
}
