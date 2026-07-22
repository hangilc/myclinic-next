"use client";

import { useEffect, useState } from "react";
import {
  listAvailableShahokokuho,
  listAvailableKoukikourei,
  listAvailableKouhi,
  startVisitWithHoken,
  setOnshi,
} from "@/lib/api";
import { onshiConfirmHoken } from "@/lib/onshi/onshi-confirm";
import { toaster } from "@/lib/toaster";
import AppCheckbox from "@/components/ui-app/AppCheckbox";
import AppDialog from "@/components/ui-app/AppDialog";
import AppButton from "@/components/ui-app/AppButton";
import type { Shahokokuho } from "@/lib/models/shahokokuho";
import type { Koukikourei } from "@/lib/models/koukikourei";
import type { Kouhi } from "@/lib/models/kouhi";
import type { HokenIdSet } from "@/lib/models/hoken-id-set";
import { ShahokokuhoWrapper } from "@/lib/wrappers/shahokokuho-wrapper";
import { KoukikoureiWrapper } from "@/lib/wrappers/koukikourei-wrapper";
import { KouhiWrapper } from "@/lib/wrappers/kouhi-wrapper";
import { DateWrapper } from "@/lib/date-wrapper";

interface RegisterExamDialogProps {
  isOpen: boolean;
  onClose: () => void;
  patientId: number;
  onRegistered: (visitId: number, onshiConfirmed: boolean) => void;
}

export default function RegisterExamDialog({
  isOpen,
  onClose,
  patientId,
  onRegistered,
}: RegisterExamDialogProps) {
  const [shahokokuhoList, setShahokokuhoList] = useState<Shahokokuho[]>([]);
  const [koukikoureiList, setKoukikoureiList] = useState<Koukikourei[]>([]);
  const [kouhiList, setKouhiList] = useState<Kouhi[]>([]);
  const [selectedShahokokuhoId, setSelectedShahokokuhoId] = useState(0);
  const [selectedKoukikoureiId, setSelectedKoukikoureiId] = useState(0);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    setError("");
    setBusy(false);
    const today = DateWrapper.today().asSqlDate();
    void Promise.all([
      listAvailableShahokokuho(patientId, today),
      listAvailableKoukikourei(patientId, today),
      listAvailableKouhi(patientId, today),
    ]).then(([shahokokuho, koukikourei, kouhi]) => {
      setShahokokuhoList(shahokokuho);
      setKoukikoureiList(koukikourei);
      setKouhiList(kouhi);
      if (shahokokuho.length > 0) {
        setSelectedShahokokuhoId(shahokokuho[0].shahokokuhoId);
        setSelectedKoukikoureiId(0);
      } else if (koukikourei.length > 0) {
        setSelectedShahokokuhoId(0);
        setSelectedKoukikoureiId(koukikourei[0].koukikoureiId);
      } else {
        setSelectedShahokokuhoId(0);
        setSelectedKoukikoureiId(0);
      }
    });
  }, [isOpen, patientId]);

  const hasSelectedHoken = selectedShahokokuhoId > 0 || selectedKoukikoureiId > 0;

  async function handleEnter() {
    if (selectedShahokokuhoId > 0 && selectedKoukikoureiId > 0) {
      setError("保険が複数選択されています。");
      return;
    }
    setBusy(true);
    setError("");
    try {
      const hokenIdSet: HokenIdSet = {
        shahokokuhoId: selectedShahokokuhoId,
        koukikoureiId: selectedKoukikoureiId,
        roujinId: 0,
        kouhi1Id: kouhiList[0]?.kouhiId ?? 0,
        kouhi2Id: kouhiList[1]?.kouhiId ?? 0,
        kouhi3Id: kouhiList[2]?.kouhiId ?? 0,
      };
      const visit = await startVisitWithHoken(patientId, hokenIdSet);
      let onshiConfirmed = false;
      if (hasSelectedHoken) {
        try {
          const today = DateWrapper.today().asSqlDate();
          const hoken = selectedShahokokuhoId > 0
            ? shahokokuhoList.find(h => h.shahokokuhoId === selectedShahokokuhoId)!
            : koukikoureiList.find(h => h.koukikoureiId === selectedKoukikoureiId)!;
          const result = await onshiConfirmHoken(hoken, today);
          if (result.ok) {
            await setOnshi({ visitId: visit.visitId, kakunin: JSON.stringify(result.result.raw) });
            onshiConfirmed = true;
          }
        } catch (e) {
          console.error("onshi confirm failed", e);
          if (e instanceof DOMException && e.name === "AbortError") {
            toaster.create({
              title: "オンライン資格確認がタイムアウトしました",
              type: "error",
              duration: 5000,
            });
          }
        }
      }
      onRegistered(visit.visitId, onshiConfirmed);
    } catch {
      setError("診察の登録に失敗しました。");
      setBusy(false);
    }
  }

  return (
    <AppDialog
      open={isOpen}
      onClose={onClose}
      title="診察登録"
      className="max-w-sm"
      footer={
        <>
          <AppButton size="sm" onClick={() => void handleEnter()} disabled={busy}>
            入力
          </AppButton>
          <AppButton size="sm" variant="outline" onClick={onClose}>
            キャンセル
          </AppButton>
        </>
      }
    >
      <div className="flex flex-col gap-2">
        <div className="font-bold">保険選択</div>
        <div>
          {shahokokuhoList.map((h) => (
            <div key={h.shahokokuhoId}>
              <AppCheckbox
                checked={selectedShahokokuhoId === h.shahokokuhoId}
                onCheckedChange={(e) => {
                  setSelectedShahokokuhoId(e.checked ? h.shahokokuhoId : 0);
                  setError("");
                }}
              >
                {ShahokokuhoWrapper.fromModel(h).rep()}
              </AppCheckbox>
            </div>
          ))}
          {koukikoureiList.map((h) => (
            <div key={h.koukikoureiId}>
              <AppCheckbox
                checked={selectedKoukikoureiId === h.koukikoureiId}
                onCheckedChange={(e) => {
                  setSelectedKoukikoureiId(e.checked ? h.koukikoureiId : 0);
                  setError("");
                }}
              >
                {KoukikoureiWrapper.fromModel(h).rep()}
              </AppCheckbox>
            </div>
          ))}
          {kouhiList.map((h) => (
            <div key={h.kouhiId} className="text-sm">
              {KouhiWrapper.fromModel(h).rep()}
            </div>
          ))}
          {shahokokuhoList.length === 0 && koukikoureiList.length === 0 && kouhiList.length === 0 && (
            <div className="text-gray-500 text-sm">保険なし</div>
          )}
        </div>
        {selectedShahokokuhoId > 0 && selectedKoukikoureiId > 0 && (
          <div className="text-[#e53e3e] text-sm">保険が複数選択されています。</div>
        )}
        {error && (
          <div className="text-[#e53e3e] border border-[#e53e3e] p-2 rounded-md text-sm">
            {error}
          </div>
        )}
      </div>
    </AppDialog>
  );
}
