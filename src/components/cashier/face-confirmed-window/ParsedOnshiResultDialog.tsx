"use client";

import { DateWrapper } from "@/lib/date-wrapper";
import AppDialog from "@/components/ui-app/AppDialog";
import AppButton from "@/components/ui-app/AppButton";
import { convertHankakuKatakanaToZenkakuHiragana } from "@/lib/zenkaku";
import type { OnshiResult } from "@/lib/onshi-result/result";
import type { ResultItem } from "@/lib/onshi-result/ResultItem";

interface ParsedOnshiResultDialogProps {
  isOpen: boolean;
  result: OnshiResult;
  onClose: () => void;
}

export default function ParsedOnshiResultDialog({
  isOpen,
  result,
  onClose,
}: ParsedOnshiResultDialogProps) {
  return (
    <AppDialog
      open={isOpen}
      onClose={onClose}
      title="資格確認結果"
      className="max-w-[420px]"
      footer={
        <AppButton size="sm" variant="outline" onClick={onClose}>
          閉じる
        </AppButton>
      }
    >
      {result.resultList.length === 0 ? (
        <div>資格確認結果なし</div>
      ) : (
        result.resultList.map((item, i) => (
          <div key={i} className="border border-gray-300 p-3 mb-2">
            <ResultItemDetail item={item} />
          </div>
        ))
      )}
    </AppDialog>
  );
}

function dateRep(date: string | undefined): string | undefined {
  if (!date) return undefined;
  try {
    return DateWrapper.from(date).render(
      (d) => `${d.gengou}${d.nen}年${d.month}月${d.day}日`,
    );
  } catch {
    return date;
  }
}

function dateTimeRep(dateTime: string | undefined): string | undefined {
  if (!dateTime) return undefined;
  try {
    return DateWrapper.from(dateTime).render(
      (d) =>
        `${d.gengou}${d.nen}年${d.month}月${d.day}日 ${d.getHours()}時${d.getMinutes()}分${d.getSeconds()}秒`,
    );
  } catch {
    return dateTime;
  }
}

function Row({
  label,
  value,
}: {
  label: string;
  value: string | number | undefined;
}) {
  if (value === undefined || value === "") return null;
  return (
    <>
      <div className="text-gray-600">{label}</div>
      <div>{value}</div>
    </>
  );
}

function ResultItemDetail({ item }: { item: ResultItem }) {
  const kourei = item.elderlyRecipientCertificateInfo;
  const gendo = item.gendogaku;
  return (
    <div className="grid grid-cols-[auto_1fr] gap-x-2.5 gap-y-0">
      <Row label="氏名" value={item.name.replace("　", " ")} />
      <Row
        label="よみ"
        value={
          item.nameKana
            ? convertHankakuKatakanaToZenkakuHiragana(item.nameKana)
            : undefined
        }
      />
      <Row label="保険者証種類" value={item.insuredCardClassification} />
      <Row label="保険者番号" value={item.insurerNumber} />
      <Row label="保険者" value={item.insurerName} />
      <Row label="被保険者記号" value={item.insuredCardSymbol} />
      <Row label="被保険者番号" value={item.insuredIdentificationNumber} />
      <Row label="枝番" value={item.insuredBranchNumber} />
      <Row label="生年月日" value={dateRep(item.birthdate)} />
      <Row label="本人・家族" value={item.personalFamilyClassification} />
      <Row label="世帯主" value={item.insuredName} />
      <Row label="別名" value={item.nameOfOther} />
      <Row label="別名よみ" value={item.nameOfOtherKana} />
      <Row label="性別" value={item.sex1} />
      <Row label="性別２" value={item.sex2} />
      <Row label="郵便番号" value={item.postNumber} />
      <Row label="住所" value={item.address} />
      <Row
        label="交付日"
        value={dateRep(item.insuredCertificateIssuanceDate)}
      />
      <Row label="期限開始" value={dateRep(item.insuredCardValidDate)} />
      <Row
        label="期限終了"
        value={dateRep(item.insuredCardExpirationDate)}
      />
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
      {kourei && (
        <>
          <Row
            label="高齢交付日"
            value={dateRep(kourei.elderlyRecipientCertificateDate)}
          />
          <Row
            label="高齢開始"
            value={dateRep(kourei.elderlyRecipientValidStartDate)}
          />
          <Row
            label="高齢終了"
            value={dateRep(kourei.elderlyRecipientValidEndDate)}
          />
          <Row
            label="高齢負担割"
            value={
              kourei.futanWari != null ? `${kourei.futanWari}割` : undefined
            }
          />
        </>
      )}
      <Row
        label="限度額同意"
        value={item.limitApplicationCertificateRelatedConsFlg}
      />
      <Row
        label="限度額同意時"
        value={dateTimeRep(
          item.limitApplicationCertificateRelatedConsTime,
        )}
      />
      {gendo && (
        <>
          <Row
            label="限度額種類"
            value={gendo.limitApplicationCertificateClassification}
          />
          <Row
            label="限度額分類"
            value={gendo.limitApplicationCertificateClassificationFlag}
          />
          <Row
            label="限度額交付"
            value={dateRep(gendo.limitApplicationCertificateDate)}
          />
          <Row
            label="限度額開始"
            value={dateRep(gendo.limitApplicationCertificateValidStartDate)}
          />
          <Row
            label="限度額終了"
            value={dateRep(gendo.limitApplicationCertificateValidEndDate)}
          />
          <Row
            label="限度額長期"
            value={gendo.limitApplicationCertificateLongTermDate}
          />
        </>
      )}
    </div>
  );
}
