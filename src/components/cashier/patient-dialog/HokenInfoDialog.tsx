"use client";

import { useEffect, useState } from "react";
import {
  countShahokokuhoUsage,
  countKoukikoureiUsage,
  countKouhiUsage,
  deleteShahokokuho,
  deleteKoukikourei,
  deleteKouhi,
} from "@/lib/api";
import { DateWrapper } from "@/lib/date-wrapper";
import type { Shahokokuho } from "@/lib/models/shahokokuho";
import type { Koukikourei } from "@/lib/models/koukikourei";
import type { Kouhi } from "@/lib/models/kouhi";
import HokenDisplay from "./HokenDisplay";
import ShahokokuhoFormDialog from "./ShahokokuhoForm";
import KoukikoureiFormDialog from "./KoukikoureiForm";
import KouhiFormDialog from "./KouhiForm";
import OnshiKakuninDialog from "./OnshiKakuninDialog";
import { usePatientDialogDispatch } from "./PatientDialogContext";
import AppDialog from "@/components/ui-app/AppDialog";
import AppButton from "@/components/ui-app/AppButton";
import AppLink from "@/components/ui-app/AppLink";

interface HokenInfoDialogProps {
  isOpen: boolean;
  hoken: Shahokokuho | Koukikourei | Kouhi;
  onClose: () => void;
}

function hokenName(h: Shahokokuho | Koukikourei | Kouhi): string {
  if ("shahokokuhoId" in h) return "社保国保";
  if ("koukikoureiId" in h) return "後期高齢";
  return "公費";
}

export default function HokenInfoDialog({
  isOpen,
  hoken,
  onClose,
}: HokenInfoDialogProps) {
  const dispatch = usePatientDialogDispatch();
  const [usageCount, setUsageCount] = useState<number | null>(null);
  const [showEdit, setShowEdit] = useState(false);
  const [showOnshiKakunin, setShowOnshiKakunin] = useState(false);

  const isNonKouhi = "shahokokuhoId" in hoken || "koukikoureiId" in hoken;

  function getConfirmDate(): string {
    if ("validUpto" in hoken && hoken.validUpto && hoken.validUpto !== "0000-00-00") {
      return hoken.validUpto;
    }
    return DateWrapper.fromDate(new Date()).asSqlDate();
  }

  useEffect(() => {
    if (!isOpen) return;
    setShowEdit(false);
    void (async () => {
      let count = 0;
      if ("shahokokuhoId" in hoken) {
        count = await countShahokokuhoUsage(hoken.shahokokuhoId);
      } else if ("koukikoureiId" in hoken) {
        count = await countKoukikoureiUsage(hoken.koukikoureiId);
      } else {
        count = await countKouhiUsage(hoken.kouhiId);
      }
      setUsageCount(count);
    })();
  }, [isOpen, hoken]);

  async function handleDelete() {
    if (usageCount != null && usageCount > 0) {
      alert("この保険はすでに使用されているので、削除できません。");
      return;
    }
    if (!confirm("この保険を削除していいですか？")) return;
    try {
      if ("shahokokuhoId" in hoken) {
        await deleteShahokokuho(hoken.shahokokuhoId);
        await dispatch({
          type: "delete-shahokokuho",
          shahokokuhoId: hoken.shahokokuhoId,
        });
      } else if ("koukikoureiId" in hoken) {
        await deleteKoukikourei(hoken.koukikoureiId);
        await dispatch({
          type: "delete-koukikourei",
          koukikoureiId: hoken.koukikoureiId,
        });
      } else {
        await deleteKouhi(hoken.kouhiId);
        await dispatch({ type: "delete-kouhi", kouhiId: hoken.kouhiId });
      }
      onClose();
    } catch {
      alert("削除に失敗しました。");
    }
  }

  return (
    <>
      <AppDialog
        open={isOpen && !showEdit}
        onClose={onClose}
        title={`${hokenName(hoken)}情報`}
        className="max-w-sm text-lg leading-[1.4]"
        footer={
          <>
            {isNonKouhi && (
              <AppLink onClick={() => setShowOnshiKakunin(true)}>資格確認</AppLink>
            )}
            {usageCount === 0 && (
              <AppLink onClick={() => void handleDelete()}>削除</AppLink>
            )}
            <AppButton size="sm" onClick={() => setShowEdit(true)}>
              編集
            </AppButton>
            <AppButton size="sm" variant="outline" onClick={onClose}>
              閉じる
            </AppButton>
          </>
        }
      >
        <div className="flex flex-col gap-2">
          <HokenDisplay hoken={hoken} />
          {usageCount != null && <div>使用回数：{usageCount}</div>}
        </div>
      </AppDialog>

      {"shahokokuhoId" in hoken && showEdit && (
        <ShahokokuhoFormDialog
          isOpen={true}
          init={hoken}
          onClose={() => setShowEdit(false)}
        />
      )}
      {"koukikoureiId" in hoken && showEdit && (
        <KoukikoureiFormDialog
          isOpen={true}
          init={hoken}
          onClose={() => setShowEdit(false)}
        />
      )}
      {"kouhiId" in hoken && showEdit && (
        <KouhiFormDialog
          isOpen={true}
          init={hoken}
          onClose={() => setShowEdit(false)}
        />
      )}

      {isNonKouhi && showOnshiKakunin && (
        <OnshiKakuninDialog
          isOpen={true}
          hoken={hoken as Shahokokuho | Koukikourei}
          confirmDate={getConfirmDate()}
          onClose={() => setShowOnshiKakunin(false)}
        />
      )}
    </>
  );
}
