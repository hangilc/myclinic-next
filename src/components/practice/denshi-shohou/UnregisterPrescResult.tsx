"use client";

import type { UnregisterResult } from "@/lib/denshi-shohou/shohou-interface";
import { getSegmentOfResultType } from "@/lib/denshi-shohou/shohou-interface";

interface UnregisterPrescResultProps {
  prescriptionId: string;
  result: UnregisterResult;
}

export default function UnregisterPrescResult({
  prescriptionId,
  result,
}: UnregisterPrescResultProps) {
  const header = result.XmlMsg.MessageHeader;
  const body = result.XmlMsg.MessageBody;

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

  const isError = body.ProcessingResultStatus === "2";

  return (
    <div className="mt-2 border rounded-md p-3">
      <div className="text-sm">処方ID：{prescriptionId}</div>
      <div className={`text-sm ${isError ? "text-[#e53e3e]" : ""}`}>
        {isError ? "エラー" : "正常終了"}
        {body.ProcessingResultMessage && `：${body.ProcessingResultMessage}`}
        {body.ProcessingResultCode && ` (${body.ProcessingResultCode})`}
      </div>
    </div>
  );
}
