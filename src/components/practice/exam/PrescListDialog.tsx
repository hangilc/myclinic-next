"use client";

import { useEffect, useState } from "react";
import type { Patient } from "@/lib/models/patient";
import {
  findAvailableShahokokuho,
  findAvailableKoukikourei,
  getClinicInfo,
} from "@/lib/api";
import { ClinicInfoWrapper } from "@/lib/wrappers/clinic-info-wrapper";
import { formatHokenshaBangou } from "@/lib/rezept/helper";
import { searchPresc, prescStatus } from "@/lib/denshi-shohou/presc-api";
import {
  checkShohouResult,
  type SearchResult,
  type StatusResult,
} from "@/lib/denshi-shohou/shohou-interface";
import { DateWrapper } from "@/lib/date-wrapper";
import AppDialog from "@/components/ui-app/AppDialog";
import AppButton from "@/components/ui-app/AppButton";
import AppLink from "@/components/ui-app/AppLink";

interface PrescListDialogProps {
  isOpen: boolean;
  onClose: () => void;
  patient: Patient;
}

interface PrescItem {
  PrescriptionId: string;
  AccessCode: string;
  CreateDateTime: string;
}

function formatDate(shohouDate: string): string {
  try {
    const d = DateWrapper.fromOnshiDate(shohouDate);
    return d.render(
      (d) => `${d.gengou}${d.nen}年${d.month}月${d.day}日`,
    );
  } catch {
    return shohouDate;
  }
}

function PrescListItem({ item }: { item: PrescItem }) {
  const [status, setStatus] = useState<StatusResult | null>(null);
  const [showStatus, setShowStatus] = useState(false);

  async function handleToggleStatus() {
    if (showStatus) {
      setShowStatus(false);
      setStatus(null);
      return;
    }
    try {
      const clinicInfo = await getClinicInfo();
      const kikancode = ClinicInfoWrapper.fromModel(clinicInfo).getShohouKikancode();
      const result = await prescStatus(kikancode, item.PrescriptionId);
      setStatus(result);
      setShowStatus(true);
    } catch (ex) {
      const msg = ex instanceof Error ? ex.message : String(ex);
      alert("処理状況の取得に失敗しました：" + msg);
    }
  }

  return (
    <div className="border border-gray-300 rounded-sm p-2 text-sm">
      <div>処方ＩＤ：{item.PrescriptionId}</div>
      <div>引換番号：{item.AccessCode}</div>
      <div>発行時刻：{formatDate(item.CreateDateTime)}</div>
      <AppLink className="text-sm" onClick={handleToggleStatus}>
        処理状況
      </AppLink>
      {showStatus && status && (
        <div className="mt-1">
          <div>{status.XmlMsg.MessageBody.PrescriptionStatus}</div>
          {status.XmlMsg.MessageBody.ReceptionPharmacyName && (
            <div>
              {status.XmlMsg.MessageBody.ReceptionPharmacyName}
              {status.XmlMsg.MessageBody.ReceptionPharmacyCode &&
                `（${status.XmlMsg.MessageBody.ReceptionPharmacyCode}）`}
            </div>
          )}
          {(status.XmlMsg.MessageBody.MessageFlg === "2" ||
            status.XmlMsg.MessageBody.DispensingResult) && (
            <div>
              {status.XmlMsg.MessageBody.MessageFlg === "2"
                ? "伝達事項あり "
                : ""}
              {status.XmlMsg.MessageBody.DispensingResult ?? ""}
            </div>
          )}
        </div>
      )}
    </div>
  );
}

export default function PrescListDialog({
  isOpen,
  onClose,
  patient,
}: PrescListDialogProps) {
  const [list, setList] = useState<PrescItem[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    setList([]);
    setError(null);
    setLoading(true);
    void loadList();
  }, [isOpen, patient.patientId]);

  async function loadList() {
    try {
      const clinicInfo = await getClinicInfo();
      const kikancode =
        ClinicInfoWrapper.fromModel(clinicInfo).getShohouKikancode();
      const today = DateWrapper.fromDate(new Date()).asSqlDate();
      const shahokokuho = await findAvailableShahokokuho(
        patient.patientId,
        today,
      );
      let result: SearchResult | undefined;
      if (shahokokuho) {
        result = await searchPresc(
          kikancode,
          formatHokenshaBangou(shahokokuho.hokenshaBangou),
          shahokokuho.hihokenshaKigou,
          shahokokuho.hihokenshaBangou,
          shahokokuho.edaban,
          undefined,
          undefined,
        );
      } else {
        const koukikourei = await findAvailableKoukikourei(
          patient.patientId,
          today,
        );
        if (koukikourei) {
          result = await searchPresc(
            kikancode,
            koukikourei.hokenshaBangou,
            undefined,
            koukikourei.hihokenshaBangou,
            undefined,
            undefined,
            undefined,
          );
        }
      }
      if (!result) {
        setError("保険情報が見つかりません。");
        return;
      }
      const err = checkShohouResult(result);
      if (err) {
        setError(err);
        return;
      }
      const items = result.XmlMsg.MessageBody.PrescriptionIdList ?? [];
      items.sort(
        (a, b) => -a.CreateDateTime.localeCompare(b.CreateDateTime),
      );
      setList(items);
    } catch (ex) {
      const msg = ex instanceof Error ? ex.message : String(ex);
      setError("処方一覧の取得に失敗しました：" + msg);
    } finally {
      setLoading(false);
    }
  }

  return (
    <AppDialog
      open={isOpen}
      onClose={onClose}
      title="処方一覧"
      className="max-w-[480px]"
      footer={
        <AppButton size="sm" variant="outline" onClick={onClose}>
          閉じる
        </AppButton>
      }
    >
      {loading ? (
        <div className="text-gray-500">読み込み中...</div>
      ) : error ? (
        <div className="text-[#e53e3e] text-sm">{error}</div>
      ) : list.length === 0 ? (
        <div className="text-gray-500 text-sm">処方がありません。</div>
      ) : (
        <div className="flex flex-col gap-2 max-h-[400px] overflow-y-auto">
          {list.map((item) => (
            <PrescListItem key={item.PrescriptionId} item={item} />
          ))}
        </div>
      )}
    </AppDialog>
  );
}
