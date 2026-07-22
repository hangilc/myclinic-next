"use client";

import { useEffect, useMemo, useState } from "react";
import type { VisitEx } from "@/lib/models/visit-ex";
import { enterRegularShinryou } from "./helper";
import type { RegularName } from "./regular-names";
import AppDialog from "@/components/ui-app/AppDialog";
import AppButton from "@/components/ui-app/AppButton";

interface KensaNames {
  left: RegularName[];
  right: RegularName[];
  preset: string[];
}

interface KensaDialogProps {
  isOpen: boolean;
  onClose: () => void;
  visit: VisitEx;
  kensa: KensaNames;
  onEnter?: (visitId: number) => Promise<void> | void;
}

interface Item {
  label: string;
  checked: boolean;
  value: string;
  preset: boolean;
}

export default function KensaDialog({
  isOpen,
  onClose,
  visit,
  kensa,
  onEnter
}: KensaDialogProps) {
  const [leftItems, setLeftItems] = useState<Item[]>([]);
  const [rightItems, setRightItems] = useState<Item[]>([]);
  const [enterError, setEnterError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const allItems = useMemo(() => [...leftItems, ...rightItems], [leftItems, rightItems]);

  useEffect(() => {
    if (!isOpen) {
      return;
    }
    const preset = kensa.preset ?? [];
    setEnterError(null);
    setIsSubmitting(false);
    setLeftItems((kensa.left ?? []).map((regularName) => regularNameToItem(regularName, preset)));
    setRightItems((kensa.right ?? []).map((regularName) => regularNameToItem(regularName, preset)));
  }, [isOpen, kensa]);

  function doPreset() {
    setLeftItems((prev) => prev.map((item) => (item.preset ? { ...item, checked: true } : item)));
    setRightItems((prev) => prev.map((item) => (item.preset ? { ...item, checked: true } : item)));
  }

  function doClear() {
    setLeftItems((prev) => prev.map((item) => ({ ...item, checked: false })));
    setRightItems((prev) => prev.map((item) => ({ ...item, checked: false })));
  }

  async function doEnter() {
    setEnterError(null);
    setIsSubmitting(true);
    const names = allItems.filter((item) => item.checked).map((item) => item.value);

    try {
      await enterRegularShinryou(visit, names, []);
      await onEnter?.(visit.visitId);
      onClose();
    } catch (error) {
      const message = error instanceof Error ? error.message : "入力に失敗しました。";
      setEnterError(message || "入力に失敗しました。");
    } finally {
      setIsSubmitting(false);
    }
  }

  function renderItem(item: Item, side: "left" | "right", index: number) {
    if (item.label.startsWith("---")) {
      return <div key={`${side}-sep-${index}`} className="h-[1em]" />;
    }

    return (
      <div key={`${side}-${item.value}-${index}`}>
        <div className="flex items-center gap-2">
          <input
            type="checkbox"
            checked={item.checked}
            onChange={(event) => {
              const nextChecked = event.target.checked;
              if (side === "left") {
                setLeftItems((prev) => {
                  const next = [...prev];
                  next[index] = { ...next[index], checked: nextChecked };
                  return next;
                });
              } else {
                setRightItems((prev) => {
                  const next = [...prev];
                  next[index] = { ...next[index], checked: nextChecked };
                  return next;
                });
              }
            }}
          />
          <div className="text-sm">{item.label}</div>
        </div>
      </div>
    );
  }

  return (
    <AppDialog
      open={isOpen}
      onClose={onClose}
      title="検査入力"
      className="max-w-[640px]"
      footer={
        <>
          <AppButton size="sm" variant="outline" onClick={doPreset} disabled={isSubmitting}>
            セット検査
          </AppButton>
          <AppButton
            size="sm"
            variant="primary"
            onClick={() => void doEnter()}
            loading={isSubmitting}
            disabled={isSubmitting}
          >
            入力
          </AppButton>
          <AppButton size="sm" variant="outline" onClick={doClear} disabled={isSubmitting}>
            クリア
          </AppButton>
          <AppButton size="sm" variant="outline" onClick={onClose} disabled={isSubmitting}>
            キャンセル
          </AppButton>
        </>
      }
    >
      {enterError ? (
        <div className="mb-3">
          <div className="text-[#e53e3e] text-sm">{enterError}</div>
        </div>
      ) : null}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
        <div>
          <div className="flex flex-col gap-2">{leftItems.map((item, i) => renderItem(item, "left", i))}</div>
        </div>
        <div>
          <div className="flex flex-col gap-2">{rightItems.map((item, i) => renderItem(item, "right", i))}</div>
        </div>
      </div>
    </AppDialog>
  );
}

function regularNameToItem(regularName: RegularName, preset: string[]): Item {
  if (typeof regularName === "string") {
    return {
      label: regularName,
      checked: false,
      value: regularName,
      preset: preset.includes(regularName)
    };
  }

  if ("name" in regularName) {
    return {
      label: regularName.label,
      checked: false,
      value: regularName.name,
      preset: preset.includes(regularName.name)
    };
  }

  return {
    label: regularName.label,
    checked: false,
    value: regularName.label,
    preset: preset.includes(regularName.label)
  };
}
