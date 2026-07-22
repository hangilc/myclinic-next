"use client";

import type { PrescInfoData } from "@/lib/denshi-shohou/presc-info";
import { DateWrapper } from "@/lib/date-wrapper";

interface PrescAuxProps {
  data: PrescInfoData;
  onValidUptoClick?: () => void;
  onBikouClick?: (index?: number) => void;
  onClinicalInfoClick?: (index?: number) => void;
  onExamInfoClick?: () => void;
}

export default function PrescAux({ data, onValidUptoClick, onBikouClick, onClinicalInfoClick, onExamInfoClick }: PrescAuxProps) {
  const validUpto = data.使用期限年月日;
  const bikou = data.備考レコード;
  const clinicalInfo = data.提供情報レコード?.提供診療情報レコード;
  const examInfo = data.提供情報レコード?.検査値データ等レコード;

  const hasAny =
    validUpto ||
    (bikou && bikou.length > 0) ||
    (clinicalInfo && clinicalInfo.length > 0) ||
    (examInfo && examInfo.length > 0);

  if (!hasAny) return null;

  function validUptoRep(value: string): string {
    return DateWrapper.fromOnshiDate(value).render(
      (d) => `${d.gengou}${d.nen}年${d.month}月${d.day}日`
    );
  }

  return (
    <div className="mt-2.5 text-sm">
      {validUpto && (
        <div className="flex gap-1.5 cursor-pointer" onClick={onValidUptoClick}>
          <div className="font-bold">有効期限</div>
          <div>{validUptoRep(validUpto)}</div>
        </div>
      )}
      {bikou && bikou.length > 0 && (
        <div>
          <div className="font-bold cursor-pointer" onClick={() => onBikouClick?.()}>
            備考
          </div>
          {bikou.map((rec, i) => (
            <div
              key={i}
              className="ml-2.5 cursor-pointer"
              onClick={() => onBikouClick?.(i)}
            >
              {rec.備考 || "（空白）"}
            </div>
          ))}
        </div>
      )}
      {clinicalInfo && clinicalInfo.length > 0 && (
        <div>
          <div className="font-bold cursor-pointer" onClick={() => onClinicalInfoClick?.()}>
            提供診療情報
          </div>
          {clinicalInfo.map((rec, i) => (
            <div
              key={i}
              className="ml-2.5 cursor-pointer"
              onClick={() => onClinicalInfoClick?.(i)}
            >
              {rec.コメント}
            </div>
          ))}
        </div>
      )}
      {examInfo && examInfo.length > 0 && (
        <div className="cursor-pointer" onClick={() => onExamInfoClick?.()}>
          <div className="font-bold">検査結果情報</div>
          {examInfo.map((rec, i) => (
            <div key={i} className="ml-2.5">
              {rec.検査値データ等}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
