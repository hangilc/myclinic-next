"use client";

import { useEffect, useState } from "react";
import {
  batchCountHokenUsage,
  deleteShahokokuho,
  deleteKoukikourei,
  deleteKouhi,
} from "@/lib/api";
import type { Shahokokuho } from "@/lib/models/shahokokuho";
import type { Koukikourei } from "@/lib/models/koukikourei";
import type { Kouhi } from "@/lib/models/kouhi";
import { ShahokokuhoWrapper } from "@/lib/wrappers/shahokokuho-wrapper";
import { KoukikoureiWrapper } from "@/lib/wrappers/koukikourei-wrapper";
import { KouhiWrapper } from "@/lib/wrappers/kouhi-wrapper";
import HokenDisplay from "./HokenDisplay";
import ShahokokuhoFormDialog from "./ShahokokuhoForm";
import KoukikoureiFormDialog from "./KoukikoureiForm";
import KouhiFormDialog from "./KouhiForm";
import {
  usePatientDialogDispatch,
  usePatientDialogState,
} from "./PatientDialogContext";
import AppDialog from "@/components/ui-app/AppDialog";
import AppButton from "@/components/ui-app/AppButton";
import AppLink from "@/components/ui-app/AppLink";

interface HokenHistoryDialogProps {
  isOpen: boolean;
  onClose: () => void;
}

interface HokenEntry {
  kind: "shahokokuho" | "koukikourei" | "kouhi";
  value: Shahokokuho | Koukikourei | Kouhi;
  rep: string;
  validFrom: string;
  usageCount: number;
  borderColor: string;
}

export default function HokenHistoryDialog({
  isOpen,
  onClose,
}: HokenHistoryDialogProps) {
  const { patient, allHokenList } = usePatientDialogState();
  const dispatch = usePatientDialogDispatch();
  const [entries, setEntries] = useState<HokenEntry[]>([]);
  const [editingEntry, setEditingEntry] = useState<HokenEntry | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    void (async () => {
      const shahoIds: number[] = [];
      const koukiIds: number[] = [];
      const kouhiIds: number[] = [];
      for (const h of allHokenList) {
        if (h.kind === "shahokokuho") shahoIds.push(h.value.shahokokuhoId);
        else if (h.kind === "koukikourei")
          koukiIds.push(h.value.koukikoureiId);
        else if (h.kind === "kouhi") kouhiIds.push(h.value.kouhiId);
      }
      const [shahoCounts, koukiCounts, _roujinCounts, kouhiCounts] =
        await batchCountHokenUsage(shahoIds, koukiIds, [], kouhiIds);
      const items: HokenEntry[] = [];
      for (const h of allHokenList) {
        if (h.kind === "shahokokuho") {
          items.push({
            kind: "shahokokuho",
            value: h.value,
            rep: ShahokokuhoWrapper.fromModel(h.value).rep(),
            validFrom: h.value.validFrom,
            usageCount: shahoCounts[h.value.shahokokuhoId] ?? 0,
            borderColor: "#3182ce", // blue.500
          });
        } else if (h.kind === "koukikourei") {
          items.push({
            kind: "koukikourei",
            value: h.value,
            rep: KoukikoureiWrapper.fromModel(h.value).rep(),
            validFrom: h.value.validFrom,
            usageCount: koukiCounts[h.value.koukikoureiId] ?? 0,
            borderColor: "#dd6b20", // orange.500
          });
        } else if (h.kind === "kouhi") {
          items.push({
            kind: "kouhi",
            value: h.value,
            rep: KouhiWrapper.fromModel(h.value).rep(),
            validFrom: h.value.validFrom,
            usageCount: kouhiCounts[h.value.kouhiId] ?? 0,
            borderColor: "#a0aec0", // gray.400
          });
        }
      }
      const kindOrder: Record<HokenEntry["kind"], number> = {
        koukikourei: 0,
        shahokokuho: 1,
        kouhi: 2,
      };
      items.sort((a, b) => {
        const k = kindOrder[a.kind] - kindOrder[b.kind];
        if (k !== 0) return k;
        return -a.validFrom.localeCompare(b.validFrom);
      });
      setEntries(items);
    })();
  }, [isOpen, allHokenList]);

  async function handleDeleteEntry(entry: HokenEntry) {
    if (!confirm(`${entry.rep}を削除していいですか？`)) return;
    try {
      if (entry.kind === "shahokokuho") {
        const id = (entry.value as Shahokokuho).shahokokuhoId;
        await deleteShahokokuho(id);
        await dispatch({ type: "delete-shahokokuho", shahokokuhoId: id });
      } else if (entry.kind === "koukikourei") {
        const id = (entry.value as Koukikourei).koukikoureiId;
        await deleteKoukikourei(id);
        await dispatch({ type: "delete-koukikourei", koukikoureiId: id });
      } else {
        const id = (entry.value as Kouhi).kouhiId;
        await deleteKouhi(id);
        await dispatch({ type: "delete-kouhi", kouhiId: id });
      }
    } catch (ex) {
      alert(
        "削除に失敗しました: " +
          (ex instanceof Error ? ex.message : String(ex))
      );
      return;
    }
  }

  return (
    <>
      <AppDialog
        open={isOpen}
        onClose={onClose}
        title="保険履歴"
        className="max-w-md text-lg leading-[1.4]"
        footer={
          <AppButton size="sm" variant="outline" onClick={onClose}>
            閉じる
          </AppButton>
        }
      >
        <div className="mb-2">
          ({patient.patientId}) {patient.lastName} {patient.firstName}
        </div>
        <div className="max-h-[500px] overflow-y-auto">
          <div className="flex flex-col gap-2">
            {entries.map((entry, i) => (
              <div
                key={i}
                className="border-2 rounded-md p-2"
                style={{ borderColor: entry.borderColor }}
              >
                <HokenDisplay hoken={entry.value} />
                <div className="flex items-center justify-between mt-1">
                  <div>使用回数：{entry.usageCount}</div>
                  <div className="flex items-center gap-3">
                    {entry.usageCount === 0 && (
                      <AppLink
                        className="text-sm"
                        onClick={() => void handleDeleteEntry(entry)}
                      >
                        削除
                      </AppLink>
                    )}
                    <AppButton
                      size="xs"
                      variant="outline"
                      onClick={() => setEditingEntry(entry)}
                    >
                      編集
                    </AppButton>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </AppDialog>
      {editingEntry?.kind === "shahokokuho" && (
        <ShahokokuhoFormDialog
          isOpen={true}
          init={editingEntry.value as Shahokokuho}
          onClose={() => setEditingEntry(null)}
        />
      )}
      {editingEntry?.kind === "koukikourei" && (
        <KoukikoureiFormDialog
          isOpen={true}
          init={editingEntry.value as Koukikourei}
          onClose={() => setEditingEntry(null)}
        />
      )}
      {editingEntry?.kind === "kouhi" && (
        <KouhiFormDialog
          isOpen={true}
          init={editingEntry.value as Kouhi}
          onClose={() => setEditingEntry(null)}
        />
      )}
    </>
  );
}
