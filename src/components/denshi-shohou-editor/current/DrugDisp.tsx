"use client";

import { useEffect, useMemo, useState } from "react";
import { Plus, ArrowUpDown, TriangleAlert } from "lucide-react";
import {
  amountDisp,
  unevenDisp,
  futanKubunDisp,
} from "@/lib/denshi-shohou/disp/disp-util";
import type { RP剤情報, 薬品情報 } from "@/lib/denshi-shohou/presc-info";
import { validate薬品情報 } from "../edit-drug/store-lib/errors";
import {
  ippanmeiKasanKindOf,
  type IppanmeiKasanKind,
} from "../edit-drug/store-lib/helpers";

interface DrugDispProps {
  drug: 薬品情報;
  group: RP剤情報;
  at: string;
  isLast: boolean;
  groupSize: number;
  showKasanInfo: boolean;
  onAddDrug: () => void;
  onDrugReorder: () => void;
}

export default function DrugDisp({
  drug,
  group,
  at,
  isLast,
  groupSize,
  showKasanInfo,
  onAddDrug,
  onDrugReorder,
}: DrugDispProps) {
  const [validationError, setValidationError] = useState<string | null>(null);
  const [kasanKind, setKasanKind] = useState<IppanmeiKasanKind | null>(null);
  const name = drug.薬品レコード.薬品名称;
  const amount = amountDisp(drug.薬品レコード);
  const drugKey = useMemo(() => JSON.stringify(drug), [drug]);
  const groupKey = useMemo(
    () => JSON.stringify(group.剤形レコード),
    [group.剤形レコード],
  );

  useEffect(() => {
    let cancelled = false;
    validate薬品情報(drug, group, at).then((result) => {
      if (cancelled) return;
      if (!result.ok) {
        setValidationError(result.errors.map((e) => e.message).join("\n"));
      } else {
        setValidationError(null);
      }
    });
    return () => { cancelled = true; };
  }, [drugKey, groupKey, at]);

  useEffect(() => {
    if (!showKasanInfo) {
      setKasanKind(null);
      return;
    }
    let cancelled = false;
    ippanmeiKasanKindOf(drug.薬品レコード, at).then((kind) => {
      if (!cancelled) setKasanKind(kind);
    });
    return () => { cancelled = true; };
  }, [drugKey, at, showKasanInfo]);

  return (
    <>
      <div>
        {validationError && (
          <span title={validationError}>
            <TriangleAlert
              size={15}
              color="red"
              style={{
                display: "inline",
                verticalAlign: "middle",
                position: "relative",
                top: "-2px",
                marginRight: "4px",
              }}
            />
          </span>
        )}
        <span>{name || "（未設定）"}</span>{" "}
        <span style={{ whiteSpace: "nowrap" }}>{amount}</span>
        {drug.不均等レコード && <>（{unevenDisp(drug.不均等レコード)}）</>}
        {showKasanInfo && kasanKind && (
          <span style={{ whiteSpace: "nowrap" }}>【{kasanKind}】</span>
        )}
        {isLast && (
          <>
            <Plus
              size={16}
              color="#007bff"
              style={{
                display: "inline",
                cursor: "pointer",
                verticalAlign: "middle",
                position: "relative",
                top: "-2px",
                marginLeft: "6px",
              }}
              onClick={(e) => {
                e.stopPropagation();
                onAddDrug();
              }}
            />
            {groupSize > 1 && (
              <ArrowUpDown
                size={16}
                color="#007bff"
                style={{
                  display: "inline",
                  cursor: "pointer",
                  verticalAlign: "middle",
                  position: "relative",
                  top: "-2px",
                  marginLeft: "4px",
                }}
                onClick={(e) => {
                  e.stopPropagation();
                  onDrugReorder();
                }}
              />
            )}
          </>
        )}
      </div>
      {drug.負担区分レコード && futanKubunDisp(drug.負担区分レコード) && (
        <div>{futanKubunDisp(drug.負担区分レコード)}</div>
      )}
      {drug.薬品補足レコード?.map((sup, i) => (
        <div key={i}>{sup.薬品補足情報}</div>
      ))}
    </>
  );
}
