"use client";

import { useEffect, useMemo, useState } from "react";

import type { Appoint } from "@/lib/models/appoint";
import {
  confirmAppoint,
  getPatientRep,
  initConfirm,
  type ConfirmError,
  type ConfirmStatus,
} from "@/lib/appoint/onshi-confirm-for-date";
import AppDialog from "@/components/ui-app/AppDialog";
import AppButton from "@/components/ui-app/AppButton";

interface OnshiConfirmDialogProps {
  isOpen: boolean;
  onClose: () => void;
  date: string;
  appoints: Appoint[];
  minLines?: number;
}

function errorColor(err: ConfirmError): string | undefined {
  switch (err) {
    case "":
      return undefined;
    case "患者番号なし":
    case "情報不一致":
    case "保険なし":
      return "orange";
    default:
      return "red";
  }
}

export default function OnshiConfirmDialog({
  isOpen,
  onClose,
  date,
  appoints,
  minLines = 12,
}: OnshiConfirmDialogProps) {
  const initial = useMemo<ConfirmStatus[]>(
    () => appoints.map(() => initConfirm()),
    [appoints],
  );
  const [statuses, setStatuses] = useState<ConfirmStatus[]>(initial);

  useEffect(() => {
    if (!isOpen) return;
    let cancelled = false;
    setStatuses(appoints.map(() => initConfirm()));
    appoints.forEach((appoint, i) => {
      void confirmAppoint(appoint, date).then((status) => {
        if (cancelled) return;
        setStatuses((prev) => {
          const next = prev.slice();
          next[i] = status;
          return next;
        });
      });
    });
    return () => {
      cancelled = true;
    };
  }, [isOpen, appoints, date]);

  const doneCount = statuses.filter((s) => s.isDone).length;
  const inProgress = doneCount < appoints.length;

  return (
    <AppDialog
      open={isOpen}
      onClose={onClose}
      title="保険証資格確認"
      className="max-w-xs"
      footer={
        <AppButton
          size="sm"
          variant="outline"
          className="border-gray-400"
          onClick={onClose}
        >
          閉じる
        </AppButton>
      }
    >
      <div className="flex flex-col gap-2 text-base">
        <div style={{ color: inProgress ? "#e53e3e" : undefined }}>
          {doneCount} / {appoints.length}
        </div>
        <div
          className="flex flex-col gap-1 max-h-[400px] overflow-y-auto"
          style={{ minHeight: `${minLines}lh` }}
        >
          {appoints.map((appoint, i) => {
            const s = statuses[i] ?? initConfirm();
            const color = errorColor(s.error);
            return (
              <div
                key={appoint.appointId}
                className={color ? "font-bold" : "font-normal"}
                style={{ color }}
              >
                {getPatientRep(appoint)}: {s.message}
              </div>
            );
          })}
        </div>
      </div>
    </AppDialog>
  );
}
