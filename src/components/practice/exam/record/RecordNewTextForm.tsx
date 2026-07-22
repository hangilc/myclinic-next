"use client";

import { useEffect, useRef, useState } from "react";
import type { VisitEx } from "@/lib/models/visit-ex";
import type { Text } from "@/lib/models/text";
import { enterText } from "@/lib/api";
import { useExamDispatch } from "../exam-state";
import AppButton from "@/components/ui-app/AppButton";
import AppLink from "@/components/ui-app/AppLink";
import AppTextarea from "@/components/ui-app/AppTextarea";
import { extractBwFromText, extractHtFromText } from "./text/bmi";
import BmiDialog from "./text/BmiDialog";

interface RecordNewTextFormProps {
  visit: VisitEx;
  onClose: () => void;
}

export default function RecordNewTextForm({
  visit,
  onClose,
}: RecordNewTextFormProps) {
  const [value, setValue] = useState("");
  const [showBmi, setShowBmi] = useState(false);
  const [pendingCaret, setPendingCaret] = useState<number | null>(null);
  const dispatch = useExamDispatch();
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  const bmiHt = extractHtFromText(value);
  const bmiBw = extractBwFromText(value);
  const isBmiText = bmiHt !== null && bmiBw !== null;

  useEffect(() => {
    textareaRef.current?.focus();
  }, []);

  useEffect(() => {
    if (pendingCaret === null) return;
    const ta = textareaRef.current;
    if (ta) {
      ta.focus();
      ta.setSelectionRange(pendingCaret, pendingCaret);
    }
    setPendingCaret(null);
  }, [pendingCaret]);

  async function doEnter() {
    const content = value.trim();
    const newText: Text = {
      textId: 0,
      visitId: visit.visitId,
      content,
      memo: undefined,
    };
    const entered = await enterText(newText);
    void dispatch({ type: "append-text", text: entered });
    setValue("");
    onClose();
  }

  return (
    <div className="flex flex-col gap-2">
      <AppTextarea
        ref={textareaRef}
        value={value}
        onChange={(event) => setValue(event.target.value)}
        rows={10}
      />
      <div className="flex items-center gap-2">
        <AppButton size="sm" onClick={doEnter} variant="primary">
          入力
        </AppButton>
        <AppButton size="sm" onClick={onClose}>
          キャンセル
        </AppButton>
        {isBmiText && (
          <AppLink onClick={() => setShowBmi(true)}>BMI計算</AppLink>
        )}
      </div>
      {showBmi && (
        <BmiDialog
          isOpen={showBmi}
          onClose={() => setShowBmi(false)}
          initHt={bmiHt?.toString() ?? ""}
          initBw={bmiBw?.toString() ?? ""}
          content={value}
          onInsert={(newContent, caretPos) => {
            setValue(newContent);
            setPendingCaret(caretPos);
          }}
        />
      )}
    </div>
  );
}
