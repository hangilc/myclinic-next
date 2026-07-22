"use client";

import { useEffect, useState } from "react";
import {
  finishCashier,
  getCharge,
  getClinicInfo,
  getPatient,
  getVisitEx,
  listPayment,
} from "@/lib/api";
import { calcRezeptMeisai, MeisaiWrapper } from "@/lib/rezept-meisai";
import type { Patient } from "@/lib/models/patient";
import type { Charge } from "@/lib/models/charge";
import type { Payment } from "@/lib/models/payment";
import type { VisitEx } from "@/lib/models/visit-ex";
import type { Op } from "@/lib/drawer/compiler/op";
import { drawReceipt } from "@/lib/drawer/forms/receipt/receipt-drawer";
import { ReceiptDrawerData } from "@/lib/drawer/forms/receipt/receipt-drawer-data";
import DrawerDialog from "@/lib/drawer/DrawerDialog";
import AppDialog from "@/components/ui-app/AppDialog";
import AppButton from "@/components/ui-app/AppButton";

interface CashierDialogProps {
  isOpen: boolean;
  visitId: number;
  patientId: number;
  onClose: () => void;
}

function formatVisitedAt(value: string): string {
  if (!value) return "";
  const d = new Date(value);
  const y = d.getFullYear();
  const m = d.getMonth() + 1;
  const day = d.getDate();
  const h = d.getHours().toString().padStart(2, "0");
  const min = d.getMinutes().toString().padStart(2, "0");
  return `${y}年${m}月${day}日 ${h}:${min}`;
}

export default function CashierDialog({
  isOpen,
  visitId,
  patientId,
  onClose,
}: CashierDialogProps) {
  const [patient, setPatient] = useState<Patient | null>(null);
  const [visitEx, setVisitEx] = useState<VisitEx | null>(null);
  const [wrapper, setWrapper] = useState<MeisaiWrapper | null>(null);
  const [charge, setCharge] = useState<Charge | null>(null);
  const [prevPayments, setPrevPayments] = useState<Payment[] | null>(null);
  const [receiptOps, setReceiptOps] = useState<Op[] | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    setWrapper(null);
    setCharge(null);
    setPrevPayments(null);
    void (async () => {
      const [p, v, m, c, pays] = await Promise.all([
        getPatient(patientId),
        getVisitEx(visitId),
        calcRezeptMeisai(visitId),
        getCharge(visitId),
        listPayment(visitId),
      ]);
      setPatient(p);
      setVisitEx(v);
      setWrapper(new MeisaiWrapper(m));
      setCharge(c);
      setPrevPayments(pays);
    })();
  }, [isOpen, visitId, patientId]);

  async function handleFinishCashier() {
    if (!charge) return;
    const now = new Date();
    const paytime =
      now.getFullYear() +
      "-" +
      String(now.getMonth() + 1).padStart(2, "0") +
      "-" +
      String(now.getDate()).padStart(2, "0") +
      " " +
      String(now.getHours()).padStart(2, "0") +
      ":" +
      String(now.getMinutes()).padStart(2, "0") +
      ":" +
      String(now.getSeconds()).padStart(2, "0");
    await finishCashier({ visitId, amount: charge.charge, paytime });
    onClose();
  }

  async function handlePrintReceipt() {
    if (!visitEx || !wrapper) return;
    try {
      const clinicInfo = await getClinicInfo();
      const data = ReceiptDrawerData.create(visitEx, wrapper, clinicInfo);
      const ops = drawReceipt(data);
      setReceiptOps(ops);
    } catch (e) {
      alert(
        "領収書の生成に失敗しました: " +
          (e instanceof Error ? e.message : String(e)),
      );
    }
  }

  const grouped = wrapper?.getGrouped();

  return (
    <>
      <AppDialog
        open={isOpen}
        onClose={onClose}
        title="会計"
        className="max-w-md text-lg leading-[1.4]"
        footer={
          <>
            <AppButton
              size="sm"
              variant="outline"
              onClick={() => void handlePrintReceipt()}
              disabled={wrapper == null || visitEx == null}
            >
              領収書印刷
            </AppButton>
            <AppButton
              size="sm"
              onClick={() => void handleFinishCashier()}
              disabled={wrapper == null || charge == null}
            >
              会計終了
            </AppButton>
            <AppButton size="sm" variant="outline" onClick={onClose}>
              キャンセル
            </AppButton>
          </>
        }
      >
        {wrapper == null || patient == null || visitEx == null || charge == null ? (
          <div>計算中...</div>
        ) : (
          <div className="flex flex-col gap-2">
            <div className="font-bold">
              ({patient.patientId}) {patient.lastName}{patient.firstName}{" "}
              {patient.lastNameYomi}{patient.firstNameYomi}
            </div>
            <div>{formatVisitedAt(visitEx.visitedAt)}</div>
            {wrapper.items.length > 0 && grouped ? (
              <div className="border border-gray-300 rounded-md p-2 max-h-[200px] overflow-y-auto">
                {Array.from(grouped.entries()).map(([section, data]) => (
                  <div key={section} className="mb-1">
                    <div className="font-bold">{data.sectionName}</div>
                    {data.items.map((entry, i) => (
                      <div key={i} className="flex justify-between pl-2">
                        <div>{entry.label}</div>
                        <div>
                          {entry.ten.toLocaleString()}x{entry.count}=
                          {(entry.ten * entry.count).toLocaleString()}
                        </div>
                      </div>
                    ))}
                  </div>
                ))}
              </div>
            ) : (
              <div>明細なし</div>
            )}
            <div>
              総点：{wrapper.totalTen().toLocaleString()}点、負担割：{wrapper.futanWari}割
            </div>
            <div className="font-bold text-[#2b6cb0]">
              請求額：{charge.charge.toLocaleString()}円
            </div>
            {visitEx.lastPayment && (
              <div className="font-bold text-[#2f855a]">
                前回受領額：{visitEx.lastPayment.amount.toLocaleString()}円{" "}
                今回差額：{(charge.charge - visitEx.lastPayment.amount).toLocaleString()}円
              </div>
            )}
            {prevPayments && prevPayments.length > 0 && (
              <div>
                <div>領収履歴</div>
                <div className="pl-2">
                  {[...prevPayments]
                    .sort((a, b) => b.paytime.localeCompare(a.paytime))
                    .map((pay, i) => (
                      <div key={i}>
                        {pay.paytime} {pay.amount.toLocaleString()}円
                      </div>
                    ))}
                </div>
              </div>
            )}
          </div>
        )}
      </AppDialog>
      {receiptOps && (
        <DrawerDialog
          isOpen={true}
          ops={receiptOps}
          width={148}
          height={105}
          scale={3}
          title="領収書印刷"
          kind="receipt"
          onClose={() => setReceiptOps(null)}
        />
      )}
    </>
  );
}
