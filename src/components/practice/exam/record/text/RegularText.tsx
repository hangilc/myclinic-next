"use client";

import { useState } from "react";
import type { Text } from "@/lib/models/text";
import { updateText } from "@/lib/api";
import { useExamDispatch } from "../../exam-state";
import RegularTextForm, { type BmiState, type EgfrState, type MailState } from "./RegularTextForm";
import MailDialog from "../../MailDialog";
import EgfrDialog from "./EgfrDialog";
import BmiDialog from "./BmiDialog";

interface RegularTextProps {
  text: Text;
}

export default function RegularText({ text }: RegularTextProps) {
  const [editing, setEditing] = useState(false);
  const [content, setContent] = useState(text.content);
  const [mailState, setMailState] = useState<MailState | null>(null);
  const [egfrState, setEgfrState] = useState<EgfrState | null>(null);
  const [bmiState, setBmiState] = useState<BmiState | null>(null);
  const dispatch = useExamDispatch();

  async function handleEnter(newContent: string) {
    const newText = { ...text, content: newContent };
    await updateText(newText);
    void dispatch({ type: "update-text", visitId: text.visitId, text: newText });
    setContent(newContent);
    setEditing(false);
  }

  if (editing) {
    return (
      <RegularTextForm
        initText={content}
        textId={text.textId}
        visitId={text.visitId}
        onEnter={handleEnter}
        onCancel={() => setEditing(false)}
        onMail={(state) => { setMailState(state); setEditing(false); }}
        onEgfr={(state) => { setEgfrState(state); setEditing(false); }}
        onBmi={(state) => { setBmiState(state); setEditing(false); }}
      />
    );
  }

  if (!content) {
    return (
      <div onClick={() => setEditing(true)} className="cursor-pointer text-gray-500">
        （空白）
      </div>
    );
  }

  return (
    <>
      <div
        onClick={() => setEditing(true)}
        className="cursor-pointer whitespace-pre-wrap leading-tight"
      >
        {content}
      </div>
      {mailState && (
        <MailDialog
          isOpen={mailState !== null}
          onClose={() => setMailState(null)}
          initTo={mailState.to}
          initFrom={mailState.from}
          initSubject={mailState.subject}
          initContent={mailState.content}
        />
      )}
      {egfrState && (
        <EgfrDialog
          isOpen={egfrState !== null}
          onClose={() => setEgfrState(null)}
          initCr={egfrState.cr}
          initAge={egfrState.age}
          initSex={egfrState.sex}
        />
      )}
      {bmiState && (
        <BmiDialog
          isOpen={bmiState !== null}
          onClose={() => setBmiState(null)}
          initHt={bmiState.ht}
          initBw={bmiState.bw}
          content={bmiState.content}
          onInsert={(newContent) => { void handleEnter(newContent); }}
        />
      )}
    </>
  );
}
