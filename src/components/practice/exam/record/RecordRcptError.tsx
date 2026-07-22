"use client";

import { useState } from "react";
import {
  checkForRcptVisits,
  type RcptVisitError,
} from "../../rcpt-check/check";
import { useExamDispatch, useExamState } from "../exam-state";
import AppButton from "@/components/ui-app/AppButton";

interface RecordRcptErrorProps {
  errors: RcptVisitError[];
  onFixed?: () => void;
  visitId: number;
}

export default function RecordRcptError({
  errors,
  onFixed,
  visitId,
}: RecordRcptErrorProps) {
  const [fixingKey, setFixingKey] = useState<string | null>(null);
  const dispatch = useExamDispatch();

  function doIgnore(error: RcptVisitError) {
    dispatch({
      type: "update-rcpt-check",
      visitId,
      modifier: (prev) => prev.filter((e) => e !== error),
    });
  }

  if (errors.length === 0) {
    return null;
  }

  async function doFix(key: string, fixer: () => Promise<void>) {
    setFixingKey(key);
    try {
      await fixer();
    } catch (ex) {
      const message = ex instanceof Error ? ex.message : String(ex);
      window.alert(message);
    } finally {
      // 修正で診療行為（メモ等）が変わるため、visit を再読込して
      // 診療行為の表示を最新化してから請求チェックを再実行する。
      await dispatch({ type: "reload-visit", visitId });
      const errors = await checkForRcptVisits([visitId]);
      dispatch({
        type: "update-rcpt-check",
        visitId,
        modifier: () => errors,
      })
    }
  }

  return (
    <div className="border border-[#feb2b2] rounded-md bg-[#fff5f5] p-2 my-1">
      <div className="flex flex-col gap-2">
        {errors.map((error, errorIndex) => (
          <div key={errorIndex}>
            <div className="flex items-center gap-2">
              <div className="text-[#9b2c2c] font-bold">
                {error.message}
              </div>
              <AppButton
                size="xs"
                variant="outline"
                className="text-black bg-white"
                onClick={() => doIgnore(error)}
              >
                無視
              </AppButton>
            </div>
            {error.fixes.map((fixer, fixerIndex) => {
              const key = `${errorIndex}-${fixerIndex}`;
              return (
                <div key={key} className="flex items-center gap-2 pl-2 mt-1">
                  {fixer.label && (
                    <div className="text-sm text-gray-700">
                      → {fixer.label}
                    </div>
                  )}
                  <AppButton
                    size="xs"
                    variant="outline"
                    className="text-[#e53e3e]"
                    onClick={() => void doFix(key, fixer.fix)}
                    loading={fixingKey === key}
                    disabled={fixingKey !== null}
                  >
                    修正
                  </AppButton>
                </div>
              );
            })}
          </div>
        ))}
      </div>
    </div>
  );
}
