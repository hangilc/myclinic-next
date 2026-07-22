"use client";

import { deleteVisit } from "@/lib/api";
import { useExamState, useExamDispatch } from "@/components/practice/exam/exam-state";
import type { VisitEx } from "@/lib/models/visit-ex";
import type { AppMenuItem } from "@/components/ui-app/AppMenu";

interface TitleMenuProps {
  visit: VisitEx;
  onShowMeisai: () => void;
  onShowHokengai: () => void;
  onIssueShinryouMeisai: () => void;
  onReceiptName: () => void;
  onRcptCheck: () => void;
}

function isMishuu(visit: VisitEx): boolean {
  const charge = visit.chargeOption?.charge;
  const pay = visit.lastPayment?.amount;
  return charge != null && charge > 0 && (pay == null || pay === 0);
}

export function useTitleMenuItems({
  visit,
  onShowMeisai,
  onShowHokengai,
  onIssueShinryouMeisai,
  onReceiptName,
  onRcptCheck,
}: TitleMenuProps): AppMenuItem[] {
  const { tempVisitId, currentVisitId } = useExamState();
  const dispatch = useExamDispatch();
  const canShowTempVisitActions = currentVisitId === 0;

  async function doDeleteVisit(): Promise<void> {
    try {
      await deleteVisit(visit.visitId);
      await dispatch({ type: "remove-visit", visitId: visit.visitId });
    } catch (e) {
      const message = e instanceof Error ? e.message : "診察の削除に失敗しました。";
      window.alert(message);
    }
  }

  async function doSetTempVisitId(): Promise<void> {
    if (!canShowTempVisitActions) {
      return;
    }
    await dispatch({ type: "set-temp-visit-id", tempVisitId: visit.visitId });
    await dispatch({ type: "reload-all-visits" });
  }

  function doClearTempVisitId(): void {
    void dispatch({ type: "set-temp-visit-id", tempVisitId: 0 });
  }

  const items: AppMenuItem[] = [];
  items.push({ label: "この診察を削除", onClick: () => void doDeleteVisit() });
  if (canShowTempVisitActions) {
    if (visit.visitId === tempVisitId) {
      items.push({ label: "暫定診察の解除", onClick: doClearTempVisitId });
    } else if (visit.visitId !== currentVisitId) {
      items.push({ label: "暫定診察に設定", onClick: () => void doSetTempVisitId() });
    }
  }
  items.push({ label: "診療明細", onClick: onShowMeisai });
  if (isMishuu(visit)) {
    items.push({
      label: "未収リストへ",
      onClick: () => void dispatch({ type: "add-to-mishuu-list", visit }),
    });
  }
  items.push({ label: "保険外", onClick: onShowHokengai });
  items.push({ label: "診療明細書発行", onClick: onIssueShinryouMeisai });
  items.push({ label: "領収書宛名", onClick: onReceiptName });
  if (visit.hoken.shahokokuho || visit.hoken.koukikourei) {
    items.push({ label: "レセプトチェック", onClick: onRcptCheck });
  }
  return items;
}
