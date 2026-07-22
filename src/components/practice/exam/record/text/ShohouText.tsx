"use client";

import { useEffect, useState } from "react";
import { useExamState } from "../../exam-state";
import type { ShohouTextMemo } from "@/lib/wrappers/text-wrapper";
import type { RP剤情報, 薬品情報 } from "@/lib/denshi-shohou/presc-info";
import { toZenkaku } from "@/lib/zenkaku";
import {
  amountDisp,
  daysTimesDisp,
  futanKubunDisp,
  unevenDisp,
  usageDisp,
} from "@/lib/denshi-shohou/disp/disp-util";
import { DateWrapper } from "@/lib/date-wrapper";
import ShohouTextForm from "./ShohouTextForm";
import {
  getGenericKind,
  rezeptIppanmeiKasanOf,
} from "@/components/denshi-shohou-editor/edit-drug/store-lib/helpers";

function DrugDisp({ drug }: { drug: 薬品情報 }) {
  const name = drug.薬品レコード.薬品名称;
  const amount = amountDisp(drug.薬品レコード);
  return (
    <div>
      <div>
        <span>{name || "（未設定）"}</span>{" "}
        <span className="whitespace-nowrap">{amount}</span>
        {drug.不均等レコード && <>（{unevenDisp(drug.不均等レコード)}）</>}
      </div>
      {drug.負担区分レコード && (
        <div>{futanKubunDisp(drug.負担区分レコード)}</div>
      )}
      {drug.薬品補足レコード?.map((sup, i) => (
        <div key={i}>{sup.薬品補足情報}</div>
      ))}
    </div>
  );
}

function GroupsDisp({ groups }: { groups: RP剤情報[] }) {
  return (
    <div className="grid grid-cols-[auto_1fr] gap-1">
      {groups.map((group, i) => (
        <div key={i} className="contents leading-tight">
          <div>{toZenkaku((i + 1).toString())}）</div>
          <div>
            <div>
              {group.薬品情報グループ.map((drug, j) => (
                <div key={j}>
                  <DrugDisp drug={drug} />
                </div>
              ))}
            </div>
            <div>
              {usageDisp(group)}{" "}
              <span className="whitespace-nowrap">{daysTimesDisp(group)}</span>
            </div>
          </div>
        </div>
      ))}
    </div>
  );
}

interface ShohouTextProps {
  textId: number;
  visitId: number;
  memo: ShohouTextMemo;
  at: string;
}

export default function ShohouText({
  memo,
  textId,
  visitId,
  at,
}: ShohouTextProps) {
  const { newPrescPrintedMap, currentVisitId } = useExamState();
  const isPrintPending =
    textId in newPrescPrintedMap && !newPrescPrintedMap[textId];
  const [editing, setEditing] = useState(false);
  const [genericStatus, setGenericStatus] = useState("");
  const shohou = memo.shohou;
  const prescriptionId = memo.prescriptionId;
  const prolog = `院外処方（電子${prescriptionId ? "登録" : ""}）`;

  useEffect(() => {
    if (visitId === currentVisitId && textId in newPrescPrintedMap) {
      rezeptIppanmeiKasanOf(shohou.RP剤情報グループ, at).then((kasan) => {
        setGenericStatus(kasan || "（一般名加算なし）");
      });
    }
  }, [memo]);

  if (editing) {
    return (
      <ShohouTextForm
        memo={memo}
        textId={textId}
        visitId={visitId}
        onClose={() => setEditing(false)}
      />
    );
  }

  return (
    <div className="mb-2.5 cursor-pointer" onClick={() => setEditing(true)}>
      <div>{prolog}</div>
      <div>Ｒｐ）</div>
      <GroupsDisp groups={shohou.RP剤情報グループ} />
      {(shohou.備考レコード ?? []).map((rec, i) => (
        <div key={i}>備考：{rec.備考}</div>
      ))}
      {shohou.使用期限年月日 && (
        <div>
          使用期限：
          {DateWrapper.fromOnshiDate(shohou.使用期限年月日).render(
            (d) => `${d.year}年${d.month}月${d.day}日（${d.youbi}）`,
          )}
        </div>
      )}
      {(shohou.提供情報レコード?.提供診療情報レコード ?? []).map((rec, i) => (
        <div key={i}>
          診療情報：{rec.薬品名称 && <>（{rec.薬品名称}）</>}
          {rec.コメント}
        </div>
      ))}
      {(shohou.提供情報レコード?.検査値データ等レコード ?? []).map((rec, i) => (
        <div key={i}>検査値等：{rec.検査値データ等}</div>
      ))}
      {shohou.引換番号 != undefined && <div>引換番号：{shohou.引換番号}</div>}
      {!prescriptionId && currentVisitId === visitId && isPrintPending && (
        <div className="text-[red]">未印刷・未発行</div>
      )}
      {genericStatus !== "" && <div className="text-[green]">{genericStatus}</div>}
    </div>
  );
}
