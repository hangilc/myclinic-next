"use client";

import { FormEvent, useEffect, useRef, useState } from "react";
import { searchIyakuhinMaster } from "@/lib/api";
import {
  CONDUCT_KIND_HIKA_CHUUSHA,
  CONDUCT_KIND_JOUMYAKU_CHUUSHA,
  CONDUCT_KIND_OTHER_CHUUSHA,
  type ConductKind,
} from "@/lib/models/conduct-kind";
import type { IyakuhinMaster } from "@/lib/models/iyakuhin-master";
import type { VisitEx } from "@/lib/models/visit-ex";
import type { ConductSpec } from "@/components/practice/exam/record/shinryou/regular-names";
import { enterRegularShinryou } from "@/components/practice/exam/record/shinryou/helper";
import { cn } from "@/lib/utils";
import AppDialog from "@/components/ui-app/AppDialog";
import AppButton from "@/components/ui-app/AppButton";
import AppInput from "@/components/ui-app/AppInput";

const kinds: { kind: ConductKind; label: string; shinryou: string[] }[] = [
  { kind: CONDUCT_KIND_HIKA_CHUUSHA, label: "皮下・筋肉注射", shinryou: ["皮内、皮下及び筋肉内注射"] },
  { kind: CONDUCT_KIND_JOUMYAKU_CHUUSHA, label: "静脈注射", shinryou: ["静脈内注射"] },
  { kind: CONDUCT_KIND_OTHER_CHUUSHA, label: "その他の注射", shinryou: [] },
];

interface EnterInjectDialogProps {
  isOpen: boolean;
  onClose: () => void;
  visit: VisitEx;
  onEnter?: () => Promise<void> | void;
}

export default function EnterInjectDialog({ isOpen, onClose, visit, onEnter }: EnterInjectDialogProps) {
  const [kindIndex, setKindIndex] = useState(0);
  const [searchText, setSearchText] = useState("");
  const [searchResult, setSearchResult] = useState<IyakuhinMaster[]>([]);
  const [selected, setSelected] = useState<IyakuhinMaster | null>(null);
  const [amountValue, setAmountValue] = useState("1");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const searchInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (isOpen) {
      setKindIndex(0);
      setSearchText("");
      setSearchResult([]);
      setSelected(null);
      setAmountValue("1");
      setIsSubmitting(false);
      queueMicrotask(() => searchInputRef.current?.focus());
    }
  }, [isOpen]);

  async function doSearch(event?: FormEvent) {
    event?.preventDefault();
    const t = searchText.trim();
    if (t !== "") {
      const result = await searchIyakuhinMaster(t, visit.visitedAt);
      setSearchResult(result);
      setSelected(null);
    }
  }

  async function doEnter() {
    if (selected == null) {
      window.alert("薬剤が選択されていません。");
      return;
    }
    const amount = parseFloat(amountValue.trim());
    if (isNaN(amount)) {
      window.alert("用量の入力が数字でありません。");
      return;
    }
    const entry = kinds[kindIndex];
    setIsSubmitting(true);
    try {
      const c: ConductSpec = {
        kind: entry.kind,
        shinryou: entry.shinryou,
        drug: [{ name: selected.iyakuhincode, amount }],
        kizai: [],
      };
      await enterRegularShinryou(visit, [], [c]);
      await onEnter?.();
      onClose();
    } catch (ex) {
      const message = ex instanceof Error ? ex.message : String(ex);
      window.alert(message);
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <AppDialog
      open={isOpen}
      onClose={onClose}
      title="注射処置入力"
      className="max-w-[400px]"
      footer={
        <>
          <AppButton size="sm" variant="primary" onClick={() => void doEnter()} disabled={!selected || isSubmitting} loading={isSubmitting}>
            入力
          </AppButton>
          <AppButton size="sm" variant="outline" onClick={onClose} disabled={isSubmitting}>
            キャンセル
          </AppButton>
        </>
      }
    >
      <div className="flex flex-col gap-3">
        <div className="text-sm">薬剤名称：{selected?.name ?? ""}</div>
        <div className="flex items-center gap-2 text-sm">
          <div>用量：</div>
          <AppInput
            size="sm"
            className="w-[6em]"
            value={amountValue}
            onChange={(e) => setAmountValue(e.target.value)}
          />
          <div>{selected?.unit ?? ""}</div>
        </div>
        <div className="flex items-center gap-3">
          {kinds.map((k, idx) => (
            <label key={idx}>
              <input
                type="radio"
                name="inject-kind"
                checked={kindIndex === idx}
                onChange={() => setKindIndex(idx)}
              />{" "}
              {k.label}
            </label>
          ))}
        </div>
        <form onSubmit={(e) => void doSearch(e)}>
          <div className="flex items-center gap-2">
            <AppInput
              ref={searchInputRef}
              size="sm"
              value={searchText}
              onChange={(e) => setSearchText(e.target.value)}
            />
            <AppButton type="submit" size="sm">
              検索
            </AppButton>
          </div>
        </form>
        <div className="h-20 overflow-y-auto border rounded-sm">
          <div className="flex flex-col">
            {searchResult.map((m) => (
              <div
                key={m.iyakuhincode}
                className={cn(
                  "px-2 py-1 cursor-pointer select-none hover:bg-gray-200",
                  selected?.iyakuhincode === m.iyakuhincode && "bg-gray-200"
                )}
                onClick={() => setSelected(m)}
              >
                <div className="text-sm">{m.name}</div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </AppDialog>
  );
}
