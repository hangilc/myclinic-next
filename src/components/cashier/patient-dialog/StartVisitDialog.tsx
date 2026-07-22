"use client";

import { useEffect, useMemo, useState } from "react";
import {
  setOnshi,
  startVisitWithHoken,
} from "@/lib/api";
import type { Shahokokuho } from "@/lib/models/shahokokuho";
import type { Koukikourei } from "@/lib/models/koukikourei";
import type { Kouhi } from "@/lib/models/kouhi";
import type { HokenIdSet } from "@/lib/models/hoken-id-set";
import { ShahokokuhoWrapper } from "@/lib/wrappers/shahokokuho-wrapper";
import { KoukikoureiWrapper } from "@/lib/wrappers/koukikourei-wrapper";
import { KouhiWrapper } from "@/lib/wrappers/kouhi-wrapper";
import { DateWrapper } from "@/lib/date-wrapper";
import { type OnshiResult } from "@/lib/onshi/onshi-confirm";
import { usePatientDialogState } from "./PatientDialogContext";
import AppCheckbox from "@/components/ui-app/AppCheckbox";
import OnshiKakuninDialog from "./OnshiKakuninDialog";
import AppDialog from "@/components/ui-app/AppDialog";
import AppButton from "@/components/ui-app/AppButton";
import AppLink from "@/components/ui-app/AppLink";

interface StartVisitDialogProps {
  isOpen: boolean;
  onClose: () => void;
  onStarted: () => void;
}

function sexRep(sex: string): string {
  return sex === "M" ? "男" : sex === "F" ? "女" : "??";
}

function calcAge(birthday: string): number {
  const today = new Date();
  const birth = new Date(birthday);
  let age = today.getFullYear() - birth.getFullYear();
  const m = today.getMonth() - birth.getMonth();
  if (m < 0 || (m === 0 && today.getDate() < birth.getDate())) age--;
  return age;
}

function formatBirthday(birthday: string): string {
  if (!birthday) return "";
  const [y, m, d] = birthday.split("-");
  return `${y}年${parseInt(m)}月${parseInt(d)}日（${calcAge(birthday)}才）`;
}

export default function StartVisitDialog({
  isOpen,
  onClose,
  onStarted,
}: StartVisitDialogProps) {
  const { patient, validHokenList } = usePatientDialogState();
  // Memoize so the reference is stable across renders — otherwise the
  // useEffect that depends on hokenList would fire every render and wipe
  // confirmedResult.
  const hokenList = useMemo(
    () => ({
      shahokokuhoList: validHokenList
        .filter((h): h is { kind: "shahokokuho"; value: Shahokokuho } =>
          h.kind === "shahokokuho",
        )
        .map((h) => h.value),
      koukikoureiList: validHokenList
        .filter((h): h is { kind: "koukikourei"; value: Koukikourei } =>
          h.kind === "koukikourei",
        )
        .map((h) => h.value),
      kouhiList: validHokenList
        .filter((h): h is { kind: "kouhi"; value: Kouhi } => h.kind === "kouhi")
        .map((h) => h.value),
    }),
    [validHokenList],
  );
  const [selectedShahokokuhoId, setSelectedShahokokuhoId] = useState<number>(0);
  const [selectedKoukikoureiId, setSelectedKoukikoureiId] = useState<number>(0);
  const [error, setError] = useState("");
  const [confirmedResult, setConfirmedResult] = useState<OnshiResult | null>(null);
  const [kakuninDialogOpen, setKakuninDialogOpen] = useState(false);

  const hasSelectedHoken = selectedShahokokuhoId > 0 || selectedKoukikoureiId > 0;
  const isConfirmed = confirmedResult !== null;

  useEffect(() => {
    if (!isOpen || !hokenList) return;
    setError("");
    setConfirmedResult(null);
    if (hokenList.shahokokuhoList.length > 0) {
      setSelectedShahokokuhoId(hokenList.shahokokuhoList[0].shahokokuhoId);
      setSelectedKoukikoureiId(0);
    } else if (hokenList.koukikoureiList.length > 0) {
      setSelectedShahokokuhoId(0);
      setSelectedKoukikoureiId(hokenList.koukikoureiList[0].koukikoureiId);
    }
  }, [isOpen, hokenList]);

  function getSelectedHoken(): Shahokokuho | Koukikourei | null {
    if (selectedShahokokuhoId > 0) {
      return hokenList?.shahokokuhoList.find(
        (h) => h.shahokokuhoId === selectedShahokokuhoId
      ) ?? null;
    }
    if (selectedKoukikoureiId > 0) {
      return hokenList?.koukikoureiList.find(
        (h) => h.koukikoureiId === selectedKoukikoureiId
      ) ?? null;
    }
    return null;
  }

  function createHokenIdSet(): HokenIdSet {
    return {
      shahokokuhoId: selectedShahokokuhoId,
      koukikoureiId: selectedKoukikoureiId,
      roujinId: 0,
      kouhi1Id: hokenList?.kouhiList[0]?.kouhiId ?? 0,
      kouhi2Id: hokenList?.kouhiList[1]?.kouhiId ?? 0,
      kouhi3Id: hokenList?.kouhiList[2]?.kouhiId ?? 0,
    };
  }

  async function doEnter(needOnshiConfirm: boolean) {
    if (selectedShahokokuhoId > 0 && selectedKoukikoureiId > 0) {
      setError("複数の保険（社保国保と後期高齢）が設定されていますので、入力できません。");
      return;
    }
    if (needOnshiConfirm && hasSelectedHoken && !isConfirmed) {
      const hoken = getSelectedHoken();
      if (hoken && "shahokokuhoId" in hoken) {
        setError("社保国保の資格確認ができていません。");
      } else {
        setError("後期高齢の資格確認ができていません。");
      }
      return;
    }
    const hokenIdSet = createHokenIdSet();
    try {
      const visit = await startVisitWithHoken(patient.patientId, hokenIdSet);
      if (confirmedResult) {
        try {
          await setOnshi({
            visitId: visit.visitId,
            kakunin: JSON.stringify(confirmedResult.raw),
          });
        } catch {
          setError("資格確認情報の登録に失敗しました。");
        }
      }
      onStarted();
    } catch {
      setError("診察の登録に失敗しました。");
    }
  }

  function handleOnshiKakunin() {
    const hoken = getSelectedHoken();
    if (!hoken) return;
    setError("");
    setKakuninDialogOpen(true);
  }

  function handleEnterWithoutOnshi() {
    if (!confirm("資格確認なしで入力していいですか？")) return;
    void doEnter(false);
  }

  const selectedHokenForKakunin = getSelectedHoken();

  return (
    <>
      <AppDialog
        open={isOpen && !kakuninDialogOpen}
        onClose={onClose}
        title="診察受付"
        className="max-w-sm text-lg leading-[1.4]"
        footer={
          <>
            {!(selectedShahokokuhoId > 0 && selectedKoukikoureiId > 0) && (
              <>
                {hasSelectedHoken && !isConfirmed ? (
                  <>
                    <AppLink className="text-sm" onClick={handleEnterWithoutOnshi}>
                      資格確認なしで入力
                    </AppLink>
                    <AppButton size="sm" onClick={handleOnshiKakunin}>
                      資格確認
                    </AppButton>
                  </>
                ) : (
                  <AppButton size="sm" onClick={() => void doEnter(true)}>
                    入力
                  </AppButton>
                )}
              </>
            )}
            <AppButton size="sm" variant="outline" onClick={onClose}>
              キャンセル
            </AppButton>
          </>
        }
      >
        <div className="flex flex-col gap-2">
          <div className="grid grid-cols-[auto_1fr] gap-1">
            <div className="text-right mr-2">患者番号</div>
            <div>{patient.patientId}</div>
            <div className="text-right mr-2">氏名</div>
            <div>{patient.lastName}{patient.firstName}</div>
            <div className="text-right mr-2">生年月日</div>
            <div>{formatBirthday(patient.birthday)}</div>
            <div className="text-right mr-2">性別</div>
            <div>{sexRep(patient.sex)}性</div>
            <div className="text-right mr-2">保険</div>
            <div>
              {hokenList?.shahokokuhoList.map((h) => (
                <div key={h.shahokokuhoId}>
                  <AppCheckbox
                    checked={selectedShahokokuhoId === h.shahokokuhoId}
                    onCheckedChange={(e) => {
                      setSelectedShahokokuhoId(e.checked ? h.shahokokuhoId : 0);
                      setError("");
                      setConfirmedResult(null);
                    }}
                  >
                    {ShahokokuhoWrapper.fromModel(h).rep()}
                  </AppCheckbox>
                </div>
              ))}
              {hokenList?.koukikoureiList.map((h) => (
                <div key={h.koukikoureiId}>
                  <AppCheckbox
                    checked={selectedKoukikoureiId === h.koukikoureiId}
                    onCheckedChange={(e) => {
                      setSelectedKoukikoureiId(e.checked ? h.koukikoureiId : 0);
                      setError("");
                      setConfirmedResult(null);
                    }}
                  >
                    {KoukikoureiWrapper.fromModel(h).rep()}
                  </AppCheckbox>
                </div>
              ))}
              {hokenList?.kouhiList.map((h) => (
                <div key={h.kouhiId}>{KouhiWrapper.fromModel(h).rep()}</div>
              ))}
            </div>
          </div>
          {isConfirmed && (
            <div className="text-[#38a169] font-bold">資格確認済</div>
          )}
          {error && (
            <div className="text-[#e53e3e] border border-[#e53e3e] p-2 rounded-md">
              {error}
            </div>
          )}
          {selectedShahokokuhoId > 0 && selectedKoukikoureiId > 0 && (
            <div className="text-[#e53e3e]">保険が複数選択されています。</div>
          )}
        </div>
      </AppDialog>
      {kakuninDialogOpen && selectedHokenForKakunin && (
        <OnshiKakuninDialog
          isOpen={true}
          hoken={selectedHokenForKakunin}
          confirmDate={DateWrapper.today().asSqlDate()}
          onClose={() => setKakuninDialogOpen(false)}
          onConfirmed={(result) => setConfirmedResult(result)}
        />
      )}
    </>
  );
}
