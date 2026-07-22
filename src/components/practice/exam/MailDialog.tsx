"use client";

import { useState } from "react";
import { sendmail } from "@/lib/api";
import AppDialog from "@/components/ui-app/AppDialog";
import AppButton from "@/components/ui-app/AppButton";
import AppInput from "@/components/ui-app/AppInput";
import AppTextarea from "@/components/ui-app/AppTextarea";

interface MailDialogProps {
  isOpen: boolean;
  onClose: () => void;
  initTo: string;
  initFrom: string;
  initSubject?: string;
  initContent?: string;
}

export default function MailDialog({
  isOpen,
  onClose,
  initTo,
  initFrom,
  initSubject = "",
  initContent = "",
}: MailDialogProps) {
  const [to, setTo] = useState(initTo);
  const [from, setFrom] = useState(initFrom);
  const [subject, setSubject] = useState(initSubject);
  const [content, setContent] = useState(initContent);
  const [sending, setSending] = useState(false);

  async function handleSend() {
    setSending(true);
    try {
      const ok = await sendmail({ to, from, subject, content });
      if (ok) {
        onClose();
      } else {
        alert("メール送信に失敗しました。");
      }
    } catch (ex) {
      const msg = ex instanceof Error ? ex.message : String(ex);
      alert("メール送信エラー：" + msg);
    } finally {
      setSending(false);
    }
  }

  return (
    <AppDialog
      open={isOpen}
      onClose={onClose}
      title="メール送信"
      className="max-w-[480px]"
      footer={
        <>
          <AppButton size="sm" onClick={() => void handleSend()} disabled={sending}>
            送信
          </AppButton>
          <AppButton size="sm" variant="outline" onClick={onClose}>
            キャンセル
          </AppButton>
        </>
      }
    >
      <div className="grid grid-cols-[auto_1fr] gap-x-2 gap-y-1.5 items-center text-sm">
        <div>To:</div>
        <AppInput size="sm" value={to} onChange={(e) => setTo(e.target.value)} />
        <div>From:</div>
        <AppInput size="sm" value={from} onChange={(e) => setFrom(e.target.value)} />
        <div>Subject:</div>
        <AppInput size="sm" value={subject} onChange={(e) => setSubject(e.target.value)} />
      </div>
      <div className="mt-2">
        <div className="text-sm mb-1">Content:</div>
        <AppTextarea
          size="sm"
          value={content}
          onChange={(e) => setContent(e.target.value)}
          rows={15}
        />
      </div>
    </AppDialog>
  );
}
