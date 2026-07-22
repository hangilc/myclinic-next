"use client";

import { useState } from "react";
import { getClinicInfo, getVisit, updateVisit } from "@/lib/api";
import {
  useExamDispatch,
  useExamState,
} from "@/components/practice/exam/exam-state";
import type { VisitEx } from "@/lib/models/visit-ex";
import { useTitleMenuItems } from "@/components/practice/exam/record/title/TitleMenu";
import MeisaiDialog from "@/components/practice/exam/record/title/MeisaiDialog";
import HokengaiListDialog from "@/components/practice/exam/record/title/HokengaiListDialog";
import { createShinryoumeisaishoData } from "@/components/practice/exam/record/title/shinryoumeisaisho";
import { drawShinryoumeisaisho } from "@/lib/drawer/forms/shinryoumeisaisho/shinryoumeisaisho-drawer";
import DrawerDialog from "@/lib/drawer/DrawerDialog";
import type { Op } from "@/lib/drawer/compiler/op";
import { checkForRcptVisits } from "../../rcpt-check/check";
import { toaster } from "@/lib/toaster";
import { AppMenu } from "@/components/ui-app/AppMenu";

function readHokengai(attr: Record<string, unknown> | undefined): string[] {
  if (!attr) return [];
  const hokengai = attr.hokengai;
  if (!Array.isArray(hokengai)) return [];
  return hokengai.filter((v): v is string => typeof v === "string" && v !== "");
}

interface RecordTitleProps {
  visit: VisitEx;
}

function formatSeireki(value: string): string {
  const date = new Date(value);
  return new Intl.DateTimeFormat("ja-JP", {
    year: "numeric",
    month: "long",
    day: "numeric",
    timeZone: "Asia/Tokyo"
  }).format(date);
}

function formatVisitedAt(value: string): string {
  const date = new Date(value);
  const formatter = new Intl.DateTimeFormat("ja-JP-u-ca-japanese", {
    era: "short",
    year: "numeric",
    month: "numeric",
    day: "numeric",
    weekday: "short",
    hour: "numeric",
    minute: "2-digit",
    hour12: true,
    timeZone: "Asia/Tokyo"
  });

  const parts = formatter.formatToParts(date);
  const get = (type: string) =>
    parts.find((part) => part.type === type)?.value ?? "";

  const era = get("era");
  const year = get("year");
  const month = get("month");
  const day = get("day");
  const weekday = get("weekday");
  const dayPeriod = get("dayPeriod");
  const hour = get("hour");
  const minute = get("minute");

  return `${era}${year}年${month}月${day}日（${weekday}） ${dayPeriod}${hour}時${minute}分`;
}

export default function RecordTitle({ visit }: RecordTitleProps) {
  const { currentVisitId, tempVisitId } = useExamState();
  const dispatch = useExamDispatch();
  const [showMeisai, setShowMeisai] = useState(false);
  const [showHokengai, setShowHokengai] = useState(false);
  const [shinryouMeisaiPages, setShinryouMeisaiPages] = useState<Op[][] | null>(null);
  const currentHokengai = readHokengai(
    visit.attributes as Record<string, unknown> | undefined,
  );

  async function writeHokengai(items: string[]): Promise<void> {
    const full = await getVisit(visit.visitId);
    const attr = (full.attributes ?? {}) as Record<string, unknown>;
    const nextAttr: Record<string, unknown> = { ...attr };
    if (items.length === 0) {
      delete nextAttr.hokengai;
    } else {
      nextAttr.hokengai = items;
    }
    await updateVisit({ ...full, attributes: nextAttr });
    await dispatch({ type: "reload-visit", visitId: visit.visitId });
  }

  async function addHokengai(name: string): Promise<void> {
    await writeHokengai([...currentHokengai, name]);
  }

  async function removeHokengai(index: number): Promise<void> {
    const next = currentHokengai.filter((_, i) => i !== index);
    await writeHokengai(next);
  }

  async function setReceiptName(): Promise<void> {
    const name = window.prompt(
      "領収書宛名（患者名にする場合は空白を、空白にする場合はスペースを入力）",
    );
    if (name === null) {
      return;
    }
    const full = await getVisit(visit.visitId);
    const attr = (full.attributes ?? {}) as Record<string, unknown>;
    const nextAttr: Record<string, unknown> = { ...attr };
    if (name === "") {
      delete nextAttr.cashierReceiptName;
    } else {
      nextAttr.cashierReceiptName = name;
    }
    await updateVisit({ ...full, attributes: nextAttr });
    await dispatch({ type: "reload-visit", visitId: visit.visitId });
  }

  async function issueShinryouMeisai(): Promise<void> {
    try {
      const clinicInfo = await getClinicInfo();
      const data = createShinryoumeisaishoData(visit, clinicInfo);
      const pages = drawShinryoumeisaisho(data);
      setShinryouMeisaiPages(pages);
    } catch (e) {
      const message = e instanceof Error ? e.message : String(e);
      window.alert("診療明細書の生成に失敗しました：" + message);
    }
  }

  async function handleRcptCheck(): Promise<void> {
    const visitId = visit.visitId;
    const result = await checkForRcptVisits([visitId]);
    dispatch({
      type: "update-rcpt-check",
      visitId: visit.visitId,
      modifier: () => result
    })
    if( result.length === 0 ){
      toaster.create({
        title: "エラーなし",
        type: "success",
        duration: 3000,
      });
    }
  }

  const titleItems = useTitleMenuItems({
    visit,
    onShowMeisai: () => setShowMeisai(true),
    onShowHokengai: () => setShowHokengai(true),
    onIssueShinryouMeisai: () => void issueShinryouMeisai(),
    onReceiptName: () => void setReceiptName(),
    onRcptCheck: () => void handleRcptCheck(),
  });

  const bgColor =
    visit.visitId === currentVisitId
      ? "#ff9"
      : visit.visitId === tempVisitId
        ? "#9ff"
        : "#eee";

  return (
    <div
      className="flex items-center justify-between px-2 py-1 mb-2"
      style={{ background: bgColor }}
    >
      <div className="font-bold" title={formatSeireki(visit.visitedAt)}>
        {formatVisitedAt(visit.visitedAt)}
      </div>
      <AppMenu
        side="bottom"
        align="end"
        items={titleItems}
        trigger={
          <button type="button" className="text-sm text-[#007bff] cursor-pointer">
            操作
          </button>
        }
      />
      <MeisaiDialog
        isOpen={showMeisai}
        visitId={visit.visitId}
        onClose={() => setShowMeisai(false)}
      />
      {showHokengai && (
        <HokengaiListDialog
          isOpen={showHokengai}
          onClose={() => setShowHokengai(false)}
          items={currentHokengai}
          onAdd={addHokengai}
          onRemove={removeHokengai}
        />
      )}
      <DrawerDialog
        isOpen={shinryouMeisaiPages !== null}
        pages={shinryouMeisaiPages ?? undefined}
        width={210}
        height={297}
        kind="shinryou-meisai"
        title="診療明細書"
        onClose={() => setShinryouMeisaiPages(null)}
      />
    </div>
  );
}
