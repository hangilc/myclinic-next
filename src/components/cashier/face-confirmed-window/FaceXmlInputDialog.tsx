"use client";

import { useState } from "react";
import { parseFaceXml } from "@/lib/onshi/onshi-face";
import type { OnshiResult } from "@/lib/onshi-result/result";
import {
  initialStateFromResult,
  resolveAll,
  type FaceConfirmState,
} from "@/lib/onshi/face-confirm-window";
import ParsedOnshiResultDialog from "./ParsedOnshiResultDialog";
import AppDialog from "@/components/ui-app/AppDialog";
import AppButton from "@/components/ui-app/AppButton";
import AppLink from "@/components/ui-app/AppLink";
import AppTextarea from "@/components/ui-app/AppTextarea";

interface FaceXmlInputDialogProps {
  isOpen: boolean;
  onClose: () => void;
  onParsed: (result: OnshiResult, initialState: FaceConfirmState) => void;
  initialXml?: string;
}

export default function FaceXmlInputDialog({
  isOpen,
  onClose,
  onParsed,
  initialXml,
}: FaceXmlInputDialogProps) {
  const [xml, setXml] = useState(initialXml ?? "");
  const [error, setError] = useState<string | null>(null);
  const [parsed, setParsed] = useState<OnshiResult | null>(null);

  function doParse() {
    const text = xml.trim();
    if (!text) {
      setError("XMLを入力してください");
      return;
    }
    try {
      setParsed(parseFaceXml(text));
      setError(null);
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    }
  }

  async function doEnter() {
    const text = xml.trim();
    if (!text) {
      setError("XMLを入力してください");
      return;
    }
    let result: OnshiResult;
    try {
      result = parseFaceXml(text);
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
      return;
    }
    setError(null);
    const base = initialStateFromResult(result);
    if (base.kind !== "initial") {
      onParsed(result, base);
      return;
    }
    const resultItem = result.resultList[0];
    const state = await resolveAll(resultItem);
    onParsed(result, state);
  }

  return (
    <>
      <AppDialog
        open={isOpen}
        onClose={onClose}
        title="顔認証 XML 入力"
        className="max-w-[700px]"
        footer={
          <>
            <AppLink className="text-sm text-[#2b6cb0]" onClick={doParse}>
              解析
            </AppLink>
            <AppButton size="sm" variant="primary" onClick={() => void doEnter()}>
              入力
            </AppButton>
            <AppButton size="sm" variant="outline" onClick={onClose}>
              キャンセル
            </AppButton>
          </>
        }
      >
        <div className="flex flex-col gap-2">
          <AppTextarea
            size="sm"
            className="font-mono min-h-[24rem]"
            value={xml}
            onChange={(e) => {
              setXml(e.target.value);
              if (error) setError(null);
            }}
            placeholder="<XmlMsg>...</XmlMsg>"
            rows={18}
            autoFocus
          />
          {error && (
            <div className="text-[#c53030] text-sm whitespace-pre-wrap">
              <div>{error}</div>
            </div>
          )}
        </div>
      </AppDialog>
      {parsed && (
        <ParsedOnshiResultDialog
          isOpen={true}
          result={parsed}
          onClose={() => setParsed(null)}
        />
      )}
    </>
  );
}
