"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import {
  listTodaysHotline,
  postHotline,
  hotlineBeep,
  listWqueueFull,
} from "@/lib/api";
import type { WqueueFull } from "@/lib/models/wqueue-full";
import {
  useAppModelEvent,
  useRawAppEvent,
} from "@/lib/app-event/use-app-event";
import type { AppEventKind, HotlineData } from "@/lib/app-event/app-event";
import type { AppEvent } from "@/lib/models/app-event";
import { printApi } from "@/lib/drawer/print-api";
import { AppMenu, type AppMenuItem } from "@/components/ui-app/AppMenu";
import { appLinkVariants } from "@/components/ui-app/AppLink";
import { cn } from "@/lib/utils";
import AppButton from "@/components/ui-app/AppButton";
import AppCheckbox from "@/components/ui-app/AppCheckbox";
import AppTextarea from "@/components/ui-app/AppTextarea";

interface HotlineMessage {
  appEventId: number;
  message: string;
  sender: string;
  recipient: string;
}

export type HotlineRole = "practice" | "reception";

const nameRepMap: Record<HotlineRole, string> = {
  practice: "診療",
  reception: "受付",
};

function nameRep(code: string): string {
  return nameRepMap[code as HotlineRole] ?? code;
}

const regularsMap: Record<HotlineRole, string[]> = {
  practice: ["診察室におねがいします。", "検査伝票おねがいします。"],
  reception: ["おはようございます。"],
};

export default function Hotline({
  sendAs,
  admin = false,
}: {
  sendAs: HotlineRole;
  admin?: boolean;
}) {
  const sendTo: HotlineRole = sendAs === "practice" ? "reception" : "practice";
  const relevants: HotlineRole[] = [sendAs, sendTo];
  const regulars = regularsMap[sendAs];
  const [silent, setSilent] = useState(false);
  const silentRef = useRef(silent);
  useEffect(() => {
    silentRef.current = silent;
  }, [silent]);
  const [sendDisabled, setSendDisabled] = useState(true);
  const [inputValue, setInputValue] = useState("");
  useEffect(() => {
    setSendDisabled(inputValue.trim() === "");
  }, [inputValue]);

  function isRelevant(h: { sender: string; recipient: string }): boolean {
    return (
      relevants.includes(h.sender as HotlineRole) ||
      relevants.includes(h.recipient as HotlineRole)
    );
  }

  const [messages, setMessages] = useState<HotlineMessage[]>([]);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const [wqueuePatients, setWqueuePatients] = useState<WqueueFull[]>([]);

  useEffect(() => {
    listTodaysHotline().then((events: AppEvent[]) => {
      if (events.length > 0) {
        const items = events
          .map((e) => ({
            appEventId: e.appEventId,
            ...(JSON.parse(e.data) as HotlineData),
          }))
          .filter(isRelevant)
          .reverse();
        setMessages(items);
      }
    });
  }, []);

  const handleHotline = useCallback(
    (kind: AppEventKind, data: HotlineData, appEventId: number) => {
      if (kind === "created" && isRelevant(data)) {
        setMessages((prev) => [{ appEventId, ...data }, ...prev]);
        if (data.recipient === sendAs && !silentRef.current) {
          beep();
        }
      }
    },
    [sendAs],
  );

  const handleRawEvent = useCallback(
    (event: import("@/lib/app-event/app-event").AppEventMessage) => {
      if (event.format === "hotline-beep") {
        if (event.data.recipient === sendAs && !silentRef.current) {
          beep();
        }
      }
    },
    [sendAs],
  );

  useAppModelEvent("hotline", handleHotline);
  useRawAppEvent(handleRawEvent);

  function beep() {
    printApi.beep().catch(() => {
      // print server may not be available
    });
  }

  async function doSend() {
    const msg = inputValue.trim();
    if (msg === "") return;
    await postHotline({ message: msg, sender: sendAs, recipient: sendTo });
    setInputValue("");
  }

  async function doRoger() {
    await postHotline({ message: "了解", sender: sendAs, recipient: sendTo });
  }

  function doBeep() {
    hotlineBeep(sendTo);
  }

  function insertIntoMessage(text: string) {
    const el = textareaRef.current;
    if (!el) {
      const stripped = text.replace("{}", "");
      setInputValue((prev) => prev + stripped);
      return;
    }
    const start = el.selectionStart;
    const end = el.selectionEnd;
    const left = inputValue.substring(0, start);
    const right = inputValue.substring(end);
    const idx = text.indexOf("{}");
    const msgLeft = idx < 0 ? text : text.substring(0, idx);
    const msgRight = idx < 0 ? "" : text.substring(idx + 2);
    const newValue = left + msgLeft + msgRight + right;
    setInputValue(newValue);
    requestAnimationFrame(() => {
      const pos = start + msgLeft.length;
      el.focus();
      el.selectionStart = pos;
      el.selectionEnd = pos;
    });
  }

  const regularItems: AppMenuItem[] = regulars.map((r) => ({
    label: r.replace("{}", ""),
    onClick: () => insertIntoMessage(r),
  }));

  const uniquePatients = [
    ...new Map(wqueuePatients.map((wq) => [wq.patient.patientId, wq])).values(),
  ];
  const patientItems: AppMenuItem[] =
    uniquePatients.length === 0
      ? [{ label: "（患者なし）", onClick: () => {}, disabled: true }]
      : uniquePatients.map((wq) => {
          const name = `${wq.patient.lastName}${wq.patient.firstName}`;
          return {
            label: name,
            onClick: () => insertIntoMessage(`${name}様、`),
          };
        });

  return (
    <div className="flex flex-col items-stretch gap-1">
      <AppTextarea
        ref={textareaRef}
        size="sm"
        value={inputValue}
        onChange={(e) => setInputValue(e.target.value)}
        rows={4}
        className="field-sizing-fixed resize-y"
        placeholder="ホットライン..."
      />
      <div className="flex flex-wrap items-center gap-1 mt-2">
        <AppButton
          size="xs"
          variant="primary"
          onClick={doSend}
          disabled={sendDisabled}
        >
          送信
        </AppButton>
        <AppButton size="xs" variant="primary" onClick={doRoger}>
          了解
        </AppButton>
        <AppButton size="xs" onClick={doBeep}>
          Beep
        </AppButton>
        {admin && (
          <AppCheckbox
            checked={silent}
            onCheckedChange={({ checked }) => setSilent(checked === true)}
          >
            Silent
          </AppCheckbox>
        )}
      </div>
      <div className="flex gap-2">
        <AppMenu
          side="bottom"
          align="start"
          items={regularItems}
          itemClassName="text-sm py-0"
          trigger={
            <button type="button" className={cn(appLinkVariants(), "text-sm")}>
              常用
            </button>
          }
        />
        <AppMenu
          side="bottom"
          align="start"
          onOpenChange={(open) => {
            if (open) {
              listWqueueFull().then(setWqueuePatients);
            }
          }}
          items={patientItems}
          itemClassName="text-sm py-0"
          trigger={
            <button type="button" className={cn(appLinkVariants(), "text-sm")}>患者</button>
          }
        />
      </div>
      <div className="border border-gray-300 p-1 h-[15em] text-sm leading-tight overflow-y-auto">
        {messages.map((h) => (
          <div key={h.appEventId} className="whitespace-pre-wrap">
            {nameRep(h.sender)}&gt; {h.message}
          </div>
        ))}
      </div>
    </div>
  );
}
