"use client";

import { useState } from "react";
import { apiPost, getVisit, resolveShinryoucode } from "@/lib/api";
import type { Visit } from "@/lib/models/visit";
import type { VisitEx } from "@/lib/models/visit-ex";
import { conductKindToCode } from "@/lib/models/conduct-kind";
import type { CreateShinryouConductRequest } from "@/lib/models/create-shinryou-conduct-request";
import { useExamState, useExamDispatch, getTargetVisitId } from "@/components/practice/exam/exam-state";
import EnterXpDialog from "@/components/practice/exam/record/conduct/EnterXpDialog";
import EnterInjectDialog from "@/components/practice/exam/record/conduct/EnterInjectDialog";
import { AppMenu } from "@/components/ui-app/AppMenu";
import { appLinkVariants } from "@/components/ui-app/AppLink";

interface RecordConductMenuProps {
  visit: VisitEx;
}

export default function RecordConductMenu({ visit }: RecordConductMenuProps) {
  const examState = useExamState();
  const dispatch = useExamDispatch();
  const [isXpOpen, setIsXpOpen] = useState(false);
  const [isInjectOpen, setIsInjectOpen] = useState(false);

  function doXp() {
    setIsXpOpen(true);
  }

  function doInject() {
    setIsInjectOpen(true);
  }

  async function doCopyAll() {
    const targetVisitId = getTargetVisitId(examState);
    if (targetVisitId === 0) {
      window.alert("コピー先がありません。");
      return;
    }
    try {
      const target: Visit = await getVisit(targetVisitId);
      const at = target.visitedAt.slice(0, 10);
      const conducts = await Promise.all(
        visit.conducts.map(async (c) => {
          const shinryouList = await Promise.all(
            c.shinryouList.map(async (s) => {
              const resolved = await resolveShinryoucode(s.shinryoucode, at);
              return {
                conductShinryouId: 0,
                conductId: 0,
                shinryoucode: resolved ?? s.shinryoucode,
              };
            })
          );
          return {
            visitId: target.visitId,
            kind: conductKindToCode(c.kind),
            labelOption: c.gazouLabel,
            shinryouList,
            drugs: c.drugs.map((d) => ({
              conductDrugId: 0,
              conductId: 0,
              iyakuhincode: d.iyakuhincode,
              amount: d.amount,
            })),
            kizaiList: c.kizaiList.map((k) => ({
              conductKizaiId: 0,
              conductId: 0,
              kizaicode: k.kizaicode,
              amount: k.amount,
            })),
          };
        })
      );
      const req: CreateShinryouConductRequest = {
        shinryouList: [],
        conducts,
      };
      await apiPost("batch-enter-shinryou-conduct", req);
      await dispatch({ type: "reload-visit", visitId: targetVisitId });
    } catch (ex) {
      const message = ex instanceof Error ? ex.message : String(ex);
      window.alert(message);
    }
  }

  return (
    <>
      <div className="flex items-center gap-3">
        <AppMenu
          side="bottom"
          align="start"
          items={[
            { label: "Ｘ線検査追加", onClick: doXp },
            { label: "注射追加", onClick: doInject },
            { label: "全部コピー", onClick: () => void doCopyAll() },
          ]}
          trigger={
            <button type="button" className={appLinkVariants()}>
              処置
            </button>
          }
        />
      </div>
      <EnterXpDialog
        isOpen={isXpOpen}
        onClose={() => setIsXpOpen(false)}
        visit={visit}
        onEnter={async () => {
          await dispatch({ type: "reload-visit", visitId: visit.visitId });
        }}
      />
      <EnterInjectDialog
        isOpen={isInjectOpen}
        onClose={() => setIsInjectOpen(false)}
        visit={visit}
        onEnter={async () => {
          await dispatch({ type: "reload-visit", visitId: visit.visitId });
        }}
      />
    </>
  );
}
