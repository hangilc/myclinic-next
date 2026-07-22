"use client";

import { useEffect, useRef, useState } from "react";
import type { VisitEx } from "@/lib/models/visit-ex";
import { calcRezeptMeisai, type Meisai, MeisaiWrapper } from "@/lib/rezept-meisai";
import {
  updateChargeValue,
  findWqueue,
  enterWqueue,
  changeWqueueState,
  finishCashier,
} from "@/lib/api";
import { DateWrapper } from "@/lib/date-wrapper";
import { useExamDispatch } from "@/components/practice/exam/exam-state";
import AppButton from "@/components/ui-app/AppButton";
import AppInput from "@/components/ui-app/AppInput";
import AppLink from "@/components/ui-app/AppLink";

const WaitCashierState = 2;

interface PaymentEditFormProps {
  visit: VisitEx;
  onClose: () => void;
}

export default function PaymentEditForm({ visit, onClose }: PaymentEditFormProps) {
  const dispatch = useExamDispatch();
  const [meisai, setMeisai] = useState<Meisai | null>(null);
  const [chargeValue, setChargeValue] = useState("");
  const chargeInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    void calcRezeptMeisai(visit.visitId).then((m) => {
      setMeisai(m);
      setChargeValue(m.charge.toString());
    });
  }, [visit.visitId]);

  useEffect(() => {
    if (meisai && chargeInputRef.current) {
      chargeInputRef.current.focus();
    }
  }, [meisai]);

  async function doPaymentFinished() {
    if (!window.confirm("領収済にしていいですか？")) return;
    const currentCharge = visit.chargeOption?.charge ?? 0;
    await finishCashier({
      visitId: visit.visitId,
      amount: currentCharge,
      paytime: DateWrapper.fromDate(new Date()).asSqlDateTime(),
    });
    await dispatch({ type: "reload-visit", visitId: visit.visitId });
    onClose();
  }

  async function doNoPayment() {
    if (!window.confirm("未収にしていいですか？")) return;
    await finishCashier({
      visitId: visit.visitId,
      amount: 0,
      paytime: DateWrapper.fromDate(new Date()).asSqlDateTime(),
    });
    await dispatch({ type: "reload-visit", visitId: visit.visitId });
    onClose();
  }

  async function doEnter() {
    const t = chargeValue.trim();
    const parsed = parseInt(t);
    if (isNaN(parsed)) {
      window.alert("請求額の入力が整数でありません");
      return;
    }
    if (parsed < 0) {
      window.alert("請求額が負の値です。");
      return;
    }
    await updateChargeValue(visit.visitId, parsed);
    const wqueueOpt = await findWqueue(visit.visitId);
    if (wqueueOpt == null) {
      await enterWqueue({ visitId: visit.visitId, waitState: WaitCashierState });
    } else {
      await changeWqueueState(visit.visitId, WaitCashierState);
    }
    onClose();
  }

  const wrapper = meisai ? new MeisaiWrapper(meisai) : null;

  return (
    <div className="border border-gray-400 p-2">
      <div className="font-bold mb-2">請求額の変更</div>
      {wrapper && (
        <div className="flex flex-col gap-1 mb-2">
          <div>診療報酬総点 {wrapper.totalTen()}点</div>
          <div>負担割 {wrapper.futanWari}割</div>
          <div>現在の請求額 {visit.chargeOption?.charge ?? 0}円</div>
          <div className="flex items-center gap-1">
            <div>変更後請求額</div>
            <AppInput
              ref={chargeInputRef}
              size="sm"
              className="w-[6em]"
              value={chargeValue}
              onChange={(e) => setChargeValue(e.target.value)}
            />
            <div>円</div>
          </div>
        </div>
      )}
      <div className="flex items-center justify-end gap-2 text-sm">
        <AppLink onClick={() => void doPaymentFinished()}>領収済に</AppLink>
        <AppLink onClick={() => void doNoPayment()}>未収に</AppLink>
        <AppLink onClick={() => { /* TODO */ }}>領収書PDF</AppLink>
        <AppButton size="xs" onClick={() => void doEnter()} disabled={meisai == null}>入力</AppButton>
        <AppButton size="xs" variant="outline" onClick={onClose}>キャンセル</AppButton>
      </div>
    </div>
  );
}
