"use client";

import { useRef, useState } from "react";

import { calcRezeptMeisai, MeisaiWrapper } from "@/lib/rezept-meisai";
import {
  concatPdfFiles,
  createPdfFile,
  deletePortalTmpFile,
  enterPayment,
  getClinicInfo,
  stampPdf,
} from "@/lib/api";
import { drawReceipt } from "@/lib/drawer/forms/receipt/receipt-drawer";
import { ReceiptDrawerData } from "@/lib/drawer/forms/receipt/receipt-drawer-data";
import { portalTmpFileUrl } from "@/lib/denshi-shohou/presc-api";
import { DateWrapper } from "@/lib/date-wrapper";
import type { VisitEx } from "@/lib/models/visit-ex";
import AppButton from "@/components/ui-app/AppButton";
import AppLink from "@/components/ui-app/AppLink";
import { useExamDispatch, useExamState } from "./exam-state";

function pad(n: number, width: number): string {
  return String(n).padStart(width, "0");
}

// yyyymmdd stamp used in the temp receipt file names, matching the Svelte
// MishuuList naming so files stay recognizable in portal-tmp.
function ymdStamp(at: Date): string {
  return `${pad(at.getFullYear(), 4)}${pad(at.getMonth() + 1, 2)}${pad(at.getDate(), 2)}`;
}

function receiptPdfFileName(visit: VisitEx): string {
  const stamp = ymdStamp(new Date(visit.visitedAt));
  return `receipt-${visit.patient.patientId}-${visit.visitId}-${stamp}.pdf`;
}

function bundlePdfFileName(patientId: number): string {
  const stamp = ymdStamp(new Date());
  return `receipt-bundle-${patientId}-${stamp}.pdf`;
}

function sumCharge(list: VisitEx[]): number {
  return list.reduce((acc, v) => acc + (v.chargeOption?.charge ?? 0), 0);
}

export default function MishuuListBox() {
  const { mishuuList } = useExamState();
  const dispatch = useExamDispatch();
  const [busy, setBusy] = useState(false);
  // Bundle files opened this session, deleted from portal-tmp on close.
  const pdfFilesRef = useRef<string[]>([]);

  if (mishuuList.length === 0) return null;

  async function doClose() {
    await dispatch({ type: "clear-mishuu-list" });
    const files = pdfFilesRef.current;
    pdfFilesRef.current = [];
    await Promise.all(files.map((file) => deletePortalTmpFile(file)));
  }

  async function doReceiptPdf(visits: VisitEx[]) {
    const patientIds = new Set(visits.map((v) => v.patient.patientId));
    if (patientIds.size === 0) return;
    if (patientIds.size > 1) {
      window.alert("エラー：複数の患者が含まれています。");
      return;
    }
    const patientId = Array.from(patientIds)[0];
    setBusy(true);
    try {
      const files: string[] = [];
      const clinicInfo = await getClinicInfo();
      await Promise.all(
        visits.map(async (visit) => {
          const file = receiptPdfFileName(visit);
          files.push(file);
          const meisai = await calcRezeptMeisai(visit.visitId);
          const data = ReceiptDrawerData.create(
            visit,
            new MeisaiWrapper(meisai),
            clinicInfo,
          );
          const ops = drawReceipt(data);
          await createPdfFile(ops, "A6_Landscape", file);
          await stampPdf(file, "receipt");
        }),
      );
      const outFile = bundlePdfFileName(patientId);
      await concatPdfFiles(files, outFile);
      // The per-visit receipts are now merged into outFile; drop them.
      await Promise.all(files.map((file) => deletePortalTmpFile(file)));
      pdfFilesRef.current.push(outFile);
      window.open(portalTmpFileUrl(outFile), "_blank");
    } catch (e) {
      window.alert(
        "領収書PDFの作成に失敗しました：" +
          (e instanceof Error ? e.message : String(e)),
      );
    } finally {
      setBusy(false);
    }
  }

  async function doFinished(visits: VisitEx[]) {
    setBusy(true);
    try {
      await Promise.all(
        visits.map((visit) =>
          enterPayment({
            visitId: visit.visitId,
            amount: visit.chargeOption?.charge ?? 0,
            paytime: DateWrapper.fromDate(new Date()).asSqlDateTime(),
          }),
        ),
      );
      await doClose();
    } catch (e) {
      window.alert(
        "会計済処理に失敗しました：" +
          (e instanceof Error ? e.message : String(e)),
      );
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="rounded-md border border-gray-300 p-2 text-sm">
      <div className="mb-1 font-bold">未収リスト</div>
      <div className="flex flex-col gap-0.5">
        {mishuuList.map((visit) => (
          <div key={visit.visitId} className="flex justify-between gap-2">
            <span>{DateWrapper.from(visit.visitedAt).format1()}</span>
            <span>{(visit.chargeOption?.charge ?? 0).toLocaleString()}円</span>
          </div>
        ))}
      </div>
      <hr className="my-1" />
      <div className="text-right font-bold">
        合計 {sumCharge(mishuuList).toLocaleString()}円
      </div>
      <div className="mt-2 flex flex-wrap items-center gap-2">
        <AppButton
          size="sm"
          disabled={busy}
          onClick={() => void doReceiptPdf(mishuuList)}
        >
          領収書PDF
        </AppButton>
        <AppButton
          size="sm"
          disabled={busy}
          onClick={() => void doFinished(mishuuList)}
        >
          会計済に
        </AppButton>
        <AppLink onClick={() => void doClose()}>閉じる</AppLink>
      </div>
    </div>
  );
}
