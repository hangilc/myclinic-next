"use client";

import { useState, useEffect } from "react";
import type { Patient } from "@/lib/models/patient";
import AppDialog from "@/components/ui-app/AppDialog";
import AppButton from "@/components/ui-app/AppButton";
import type { Shahokokuho } from "@/lib/models/shahokokuho";
import type { Koukikourei } from "@/lib/models/koukikourei";
import {
  onshiConfirmHoken,
  type OnshiResult,
  type ParsedResultItem,
} from "@/lib/onshi/onshi-confirm";
import { getPatient, updatePatient } from "@/lib/api";
import {
  usePatientDialogDispatch,
  usePatientDialogState,
} from "./PatientDialogContext";

interface OnshiKakuninDialogProps {
  isOpen: boolean;
  hoken: Shahokokuho | Koukikourei;
  confirmDate: string;
  onClose: () => void;
  // Fired once when the onshi server returns a successful confirmation
  // (no consistency errors, or errors resolved via the onshi-name update).
  onConfirmed?: (result: OnshiResult) => void;
}

function checkPatientConsistency(
  ri: ParsedResultItem,
  patient: Patient,
): { errors: string[]; nameOnly: boolean; onshiName: string | undefined } {
  const errors: string[] = [];
  let hasNameError = false;
  let onshiName: string | undefined;

  if (ri.name) {
    const patientFullName = patient.lastName + "　" + patient.firstName;
    const storedOnshiName = patient.memo?.["onshi-name"] as string | undefined;
    if (ri.name !== patientFullName && (!storedOnshiName || ri.name !== storedOnshiName)) {
      errors.push(
        `患者の名前が一致しません。登録されている情報：${patientFullName}。確認された情報：${ri.name}。`
      );
      hasNameError = true;
      onshiName = ri.name;
    }
  }

  if (ri.birthdate) {
    const onshiBirthday = ri.birthdate;
    const patientBirthday = patient.birthday.replaceAll("-", "");
    if (onshiBirthday !== patientBirthday) {
      errors.push(
        `患者の生年月日が一致しません。登録されている情報：${patient.birthday}。確認された情報：${ri.birthdate}。`
      );
    }
  }

  if (ri.sex) {
    const patientSex = patient.sex === "M" ? "男" : "女";
    if (ri.sex !== patientSex) {
      errors.push(
        `患者の性別が一致しません。登録されている情報：${patientSex}。確認された情報：${ri.sex}。`
      );
    }
  }

  return {
    errors,
    nameOnly: hasNameError && errors.length === 1,
    onshiName: hasNameError ? onshiName : undefined,
  };
}

export default function OnshiKakuninDialog({
  isOpen,
  hoken,
  confirmDate,
  onClose,
  onConfirmed,
}: OnshiKakuninDialogProps) {
  const { patient } = usePatientDialogState();
  const dispatch = usePatientDialogDispatch();
  const [errors, setErrors] = useState<string[]>([]);
  const [announce, setAnnounce] = useState("");
  const [result, setResult] = useState<OnshiResult | undefined>();
  const [showDetail, setShowDetail] = useState(false);
  const [updateOnshiNameData, setUpdateOnshiNameData] = useState<
    { patientId: number; onshiName: string } | undefined
  >();

  useEffect(() => {
    if (!isOpen) return;
    setErrors([]);
    setAnnounce("問い合わせ中");
    setResult(undefined);
    setShowDetail(false);
    setUpdateOnshiNameData(undefined);

    let cancelled = false;

    (async () => {
      try {
        const confirmResult = await onshiConfirmHoken(hoken, confirmDate);
        if (cancelled) return;

        if (confirmResult.ok) {
          setResult(confirmResult.result);
          const ri = confirmResult.result.resultItem;
          if (ri) {
            const pc = checkPatientConsistency(ri, patient);
            if (pc.errors.length > 0) {
              setErrors(pc.errors);
              setAnnounce("");
              if (pc.nameOnly && pc.onshiName) {
                setUpdateOnshiNameData({
                  patientId: patient.patientId,
                  onshiName: pc.onshiName,
                });
              }
            } else {
              setErrors([]);
              setAnnounce("資格確認成功");
              onConfirmed?.(confirmResult.result);
            }
          } else {
            setAnnounce("資格確認成功");
            onConfirmed?.(confirmResult.result);
          }
        } else if (confirmResult.error === "inconsistent") {
          setResult(confirmResult.result);
          const ri = confirmResult.result.resultItem;
          const patientErrors = ri
            ? checkPatientConsistency(ri, patient).errors
            : [];
          setErrors([...patientErrors, ...confirmResult.messages]);
          setAnnounce("");
        } else {
          setErrors([
            "オンライン資格確認に失敗しました。",
            confirmResult.message,
          ]);
          setAnnounce("");
        }
      } catch (ex) {
        if (cancelled) return;
        setErrors([
          "資格確認サーバー問い合わせエラー。",
          ex instanceof Error ? ex.message : String(ex),
        ]);
        setAnnounce("");
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [isOpen, hoken, confirmDate, patient]);

  async function handleSetOnshiName() {
    if (!updateOnshiNameData) return;
    try {
      const p = await getPatient(updateOnshiNameData.patientId);
      const memo = { ...(p.memo ?? {}), "onshi-name": updateOnshiNameData.onshiName };
      const updated = { ...p, memo };
      await updatePatient(updated);
      await dispatch({ type: "set-patient", patient: updated });
      if (result) onConfirmed?.(result);
      onClose();
    } catch (ex) {
      alert(
        "更新に失敗しました: " +
          (ex instanceof Error ? ex.message : String(ex))
      );
    }
  }

  return (
    <AppDialog
      open={isOpen}
      onClose={onClose}
      title="オンライン資格確認"
      className="max-w-sm text-lg leading-[1.4]"
      footer={
        <AppButton size="sm" variant="outline" onClick={onClose}>
          閉じる
        </AppButton>
      }
    >
      {errors.length > 0 && (
        <div className="border border-[red] p-3 text-[red] my-2">
          {errors.map((e, i) => (
            <div key={i}>{e}</div>
          ))}
        </div>
      )}
      {announce && <div className="my-2">{announce}</div>}
      {updateOnshiNameData && (
        <div className="border border-gray-300 rounded-md p-3 my-2">
          <div className="mb-2">
            この名前をオンライン資格確認の際には使用しますか？
          </div>
          <AppButton size="sm" onClick={() => void handleSetOnshiName()}>
            はい
          </AppButton>
        </div>
      )}
      {result?.resultItem && (
        <div className="mt-2">
          <div
            className="flex items-center gap-1 cursor-pointer"
            onClick={() => setShowDetail(!showDetail)}
          >
            <div>確認情報詳細</div>
            <svg
              xmlns="http://www.w3.org/2000/svg"
              fill="none"
              viewBox="0 0 24 24"
              strokeWidth="1.5"
              stroke="gray"
              width="16"
              height="16"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                d={
                  showDetail
                    ? "M4.5 15.75l7.5-7.5 7.5 7.5"
                    : "M19.5 8.25l-7.5 7.5-7.5-7.5"
                }
              />
            </svg>
          </div>
          {showDetail && (
            <div className="max-h-[300px] overflow-y-auto p-2">
              <div className="border border-[green] p-3">
                <ResultDetail item={result.resultItem} />
              </div>
            </div>
          )}
        </div>
      )}
    </AppDialog>
  );
}

function ResultDetail({ item }: { item: ParsedResultItem }) {
  const Row = ({
    label,
    value,
  }: {
    label: string;
    value: string | undefined;
  }) =>
    value ? (
      <>
        <div className="text-gray-600">{label}</div>
        <div>{value}</div>
      </>
    ) : null;

  const g = item.gendogaku;
  return (
    <div className="grid grid-cols-[auto_1fr] gap-x-2.5 gap-y-0">
      <Row label="氏名" value={item.name?.replace("　", " ")} />
      <Row label="よみ" value={item.nameKana} />
      <Row label="保険者証種類" value={item.insuredCardClassification} />
      <Row label="保険者番号" value={item.insurerNumber} />
      <Row label="保険者" value={item.insurerName} />
      <Row label="被保険者記号" value={item.insuredCardSymbol} />
      <Row label="被保険者番号" value={item.insuredIdentificationNumber} />
      <Row label="枝番" value={item.insuredBranchNumber} />
      <Row label="生年月日" value={item.birthdate} />
      <Row label="本人・家族" value={item.personalFamilyClassification} />
      <Row label="世帯主" value={item.insuredName} />
      <Row label="別名" value={item.nameOfOther} />
      <Row label="別名よみ" value={item.nameOfOtherKana} />
      <Row label="性別" value={item.sex} />
      <Row label="性別２" value={item.sex2} />
      <Row label="郵便番号" value={item.postNumber} />
      <Row label="住所" value={item.address} />
      <Row label="交付日" value={item.insuredCertificateIssuanceDate} />
      <Row label="期限開始" value={item.insuredCardValidDate} />
      <Row label="期限終了" value={item.insuredCardExpirationDate} />
      <Row
        label="後期高齢"
        value={
          item.koukikoureiFutanWari != null
            ? `${item.koukikoureiFutanWari}割`
            : undefined
        }
      />
      <Row label="未就学" value={item.preschoolClassification} />
      <Row label="資格喪失事由" value={item.reasonOfLoss} />
      <Row label="高齢交付日" value={item.elderlyRecipientCertificateDate} />
      <Row label="高齢開始" value={item.elderlyRecipientValidStartDate} />
      <Row label="高齢終了" value={item.elderlyRecipientValidEndDate} />
      <Row
        label="高齢負担割"
        value={
          item.elderlyFutanWari != null
            ? `${item.elderlyFutanWari}割`
            : undefined
        }
      />
      <Row label="限度額同意" value={item.limitAppConsFlg} />
      <Row label="限度額同意時" value={item.limitAppConsTime} />
      {g && (
        <>
          <Row label="限度額種類" value={g.classification} />
          <Row label="限度額分類" value={g.classificationFlag} />
          <Row label="限度額交付" value={g.date} />
          <Row label="限度額開始" value={g.validStartDate} />
          <Row label="限度額終了" value={g.validEndDate} />
          <Row label="限度額長期" value={g.longTermDate} />
        </>
      )}
    </div>
  );
}
