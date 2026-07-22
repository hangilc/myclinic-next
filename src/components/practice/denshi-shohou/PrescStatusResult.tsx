"use client";

import type { StatusResult } from "@/lib/denshi-shohou/shohou-interface";
import { getSegmentOfResultType } from "@/lib/denshi-shohou/shohou-interface";

interface PrescStatusResultProps {
  prescriptionId: string;
  status: StatusResult;
}

export default function PrescStatusResult({
  prescriptionId,
  status,
}: PrescStatusResultProps) {
  const header = status.XmlMsg.MessageHeader;
  const body = status.XmlMsg.MessageBody;

  if (header.SegmentOfResult !== "1") {
    return (
      <div className="mt-2">
        <div className="text-[#e53e3e] text-sm">
          {getSegmentOfResultType(header.SegmentOfResult)}
          {header.ErrorMessage && `：${header.ErrorMessage}`}
          {header.ErrorCode && ` (${header.ErrorCode})`}
        </div>
      </div>
    );
  }

  return (
    <div className="mt-2 border rounded-md p-3">
      <div className="text-sm">処方ID：{prescriptionId}</div>
      <div className="text-sm">{body.PrescriptionStatus}</div>
      {body.ReceptionPharmacyName && (
        <div className="text-sm">
          薬局：{body.ReceptionPharmacyName}
          {body.ReceptionPharmacyCode && `（${body.ReceptionPharmacyCode}）`}
        </div>
      )}
      {body.MessageFlg === "2" && <div className="text-sm">伝達事項あり</div>}
      {body.DispensingResult && (
        <div className="mt-1 text-sm whitespace-pre-wrap">
          {formatDispensingResult(body.DispensingResult)}
        </div>
      )}
    </div>
  );
}

function formatDispensingResult(encoded: string): string {
  try {
    const decoded = atob(encoded);
    return decoded;
  } catch {
    return encoded;
  }
}
