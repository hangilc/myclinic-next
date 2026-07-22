"use client";

import { useState } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { getSegmentOfResultType, type StatusResult } from "@/lib/denshi-shohou/shohou-interface";
import { prescStatus } from "@/lib/denshi-shohou/presc-api";
import AppButton from "@/components/ui-app/AppButton";

const PAGE_SIZE = 10;

interface SearchPrescribedResultProps {
  raw: string;
  kikancode: string;
}

interface MessageHeader {
  SegmentOfResult: string;
  ErrorCode?: string;
  ErrorMessage?: string;
  [key: string]: unknown;
}

interface MessageBody {
  ProcessingResultStatus?: string;
  ProcessingResultCode?: string;
  ProcessingResultMessage?: string;
  DispensingResultList?: DispensingResultEntry[];
  [key: string]: unknown;
}

interface DispensingResultEntry {
  PrescriptionId?: string;
  DispensingDate?: string;
  ReceptionPharmacyCode?: string;
  ReceptionPharmacyName?: string;
  [key: string]: unknown;
}

interface ParsedResult {
  XmlMsg: {
    MessageHeader: MessageHeader;
    MessageBody?: MessageBody;
  };
}

function formatOnshiDate(s: string): string {
  if (s.length >= 8) {
    return `${s.slice(0, 4)}/${s.slice(4, 6)}/${s.slice(6, 8)}`;
  }
  return s;
}

function StatusDisplay({ status }: { status: StatusResult }) {
  const body = status.XmlMsg.MessageBody;
  return (
    <div className="mt-1 ml-4 p-2 bg-gray-50 rounded-md text-sm">
      <div>{body.PrescriptionStatus}</div>
      {body.ReceptionPharmacyName && (
        <div>
          薬局：{body.ReceptionPharmacyName}
          {body.ReceptionPharmacyCode && `（${body.ReceptionPharmacyCode}）`}
        </div>
      )}
      {body.MessageFlg === "2" && <div>伝達事項あり</div>}
    </div>
  );
}

function EntryItem({
  entry,
  index,
  kikancode,
}: {
  entry: DispensingResultEntry;
  index: number;
  kikancode: string;
}) {
  const [status, setStatus] = useState<StatusResult | null>(null);
  const [statusError, setStatusError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function handleClick() {
    if (status) {
      setStatus(null);
      return;
    }
    const prescId = entry.PrescriptionId
      ?? (entry.PrescriptionID as string | undefined)
      ?? (entry.prescriptionId as string | undefined);
    if (!prescId) {
      console.log("entry has no PrescriptionId. Available keys:", Object.keys(entry), "entry:", entry);
      setStatusError(`処方IDが見つかりません（フィールド：${Object.keys(entry).join(", ")}）`);
      return;
    }
    setStatusError(null);
    setLoading(true);
    try {
      const res = await prescStatus(kikancode, prescId);
      setStatus(res);
    } catch (e) {
      setStatusError(e instanceof Error ? e.message : String(e));
    } finally {
      setLoading(false);
    }
  }

  return (
    <div
      key={index}
      className="border rounded-md p-2 cursor-pointer hover:bg-gray-50"
      onClick={() => void handleClick()}
    >
      {entry.PrescriptionId && (
        <div className="text-sm">処方ID：{entry.PrescriptionId}</div>
      )}
      {entry.DispensingDate && (
        <div className="text-sm">調剤日：{formatOnshiDate(entry.DispensingDate)}</div>
      )}
      {entry.ReceptionPharmacyName && (
        <div className="text-sm">
          薬局：{entry.ReceptionPharmacyName}
          {entry.ReceptionPharmacyCode && `（${entry.ReceptionPharmacyCode}）`}
        </div>
      )}
      {Object.entries(entry)
        .filter(
          ([k]) =>
            ![
              "PrescriptionId",
              "DispensingDate",
              "ReceptionPharmacyCode",
              "ReceptionPharmacyName",
            ].includes(k)
        )
        .map(([k, v]) => (
          <div key={k} className="text-sm">
            {k}：{typeof v === "string" ? v : JSON.stringify(v)}
          </div>
        ))}
      {loading && <div className="text-sm text-gray-500 mt-1">読み込み中...</div>}
      {statusError && <div className="text-sm text-[#e53e3e] mt-1">{statusError}</div>}
      {status && <StatusDisplay status={status} />}
    </div>
  );
}

export default function SearchPrescribedResult({
  raw,
  kikancode,
}: SearchPrescribedResultProps) {
  const [page, setPage] = useState(1);

  let parsed: ParsedResult | undefined;
  try {
    parsed = JSON.parse(raw) as ParsedResult;
  } catch {
    // not JSON
  }

  if (!parsed?.XmlMsg) {
    return (
      <div className="mt-2 p-2 border rounded-md text-sm whitespace-pre-wrap">
        {raw}
      </div>
    );
  }

  const header = parsed.XmlMsg.MessageHeader;
  const body = parsed.XmlMsg.MessageBody;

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

  if (!body) {
    return (
      <div className="mt-2">
        <div className="text-sm">結果なし</div>
      </div>
    );
  }

  const list = body.DispensingResultList
    ?? Object.values(body).find((v): v is DispensingResultEntry[] => Array.isArray(v) && v.length > 0);

  if (list && list.length > 0) {
    const sorted = [...list].sort((a, b) => {
      const da = (a.UpdateDateTime as string) ?? "";
      const db = (b.UpdateDateTime as string) ?? "";
      return db.localeCompare(da);
    });
    const totalPages = Math.ceil(list.length / PAGE_SIZE);
    const start = (page - 1) * PAGE_SIZE;
    const pageItems = sorted.slice(start, start + PAGE_SIZE);

    return (
      <div className="mt-2 flex flex-col gap-2">
        {body.ProcessingResultStatus === "2" && body.ProcessingResultMessage && (
          <div className="text-[#e53e3e] text-sm">{body.ProcessingResultMessage}</div>
        )}
        <div className="text-sm">{list.length}件</div>
        {pageItems.map((entry, i) => (
          <EntryItem key={start + i} entry={entry} index={start + i} kikancode={kikancode} />
        ))}
        {list.length > PAGE_SIZE && (
          <div className="flex flex-wrap items-center gap-2">
            <AppButton
              size="sm"
              variant="outline"
              aria-label="前へ"
              disabled={page <= 1}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
            >
              <ChevronLeft size={14} />
            </AppButton>
            {Array.from({ length: totalPages }, (_, i) => i + 1).map((pn) => (
              <AppButton
                key={pn}
                size="sm"
                variant="outline"
                className={pn === page ? "font-bold border-gray-700" : undefined}
                onClick={() => setPage(pn)}
              >
                {pn}
              </AppButton>
            ))}
            <AppButton
              size="sm"
              variant="outline"
              aria-label="次へ"
              disabled={page >= totalPages}
              onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
            >
              <ChevronRight size={14} />
            </AppButton>
            <span className="text-sm">{page} / {totalPages}</span>
          </div>
        )}
      </div>
    );
  }

  return (
    <div className="mt-2 flex flex-col gap-2">
      {body.ProcessingResultStatus === "2" && body.ProcessingResultMessage && (
        <div className="text-[#e53e3e] text-sm">{body.ProcessingResultMessage}</div>
      )}
      <div className="p-2 border rounded-md">
        {Object.entries(body)
          .filter(
            ([k]) =>
              !["ProcessingResultStatus", "ProcessingResultCode", "ProcessingResultMessage"].includes(k)
          )
          .map(([k, v]) => (
            <div key={k} className="text-sm">
              {k}：{typeof v === "string" ? v : JSON.stringify(v, null, 2)}
            </div>
          ))}
        {Object.keys(body).filter(
          (k) =>
            !["ProcessingResultStatus", "ProcessingResultCode", "ProcessingResultMessage"].includes(k)
        ).length === 0 && (
          <div className="text-sm">該当データなし</div>
        )}
      </div>
    </div>
  );
}
