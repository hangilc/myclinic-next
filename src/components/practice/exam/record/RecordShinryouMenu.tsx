"use client";

import { useState } from "react";
import { apiGet, batchEnterShinryou, deleteShinryou } from "@/lib/api";
import type { Visit } from "@/lib/models/visit";
import type { VisitEx } from "@/lib/models/visit-ex";
import {
  useExamState,
  useExamDispatch,
  getTargetVisitId,
} from "@/components/practice/exam/exam-state";
import RegularDialog from "@/components/practice/exam/record/shinryou/RegularDialog";
import KensaDialog from "@/components/practice/exam/record/shinryou/KensaDialog";
import SearchDialog from "@/components/practice/exam/record/shinryou/SearchDialog";
import DeleteSelectedDialog from "@/components/practice/exam/record/shinryou/DeleteSelectedDialog";
import CopySelectedDialog from "@/components/practice/exam/record/shinryou/CopySelectedDialog";
import { kensaNames } from "@/components/practice/exam/record/shinryou/kensa-names";
import { checkForRcptVisits } from "../../rcpt-check/check";
import { AppMenu } from "@/components/ui-app/AppMenu";
import AppLink, { appLinkVariants } from "@/components/ui-app/AppLink";

interface RecordShinryouMenuProps {
  visit: VisitEx;
  onDone: () => void;
}

export default function RecordShinryouMenu({
  visit,
  onDone,
}: RecordShinryouMenuProps) {
  const examState = useExamState();
  const dispatch = useExamDispatch();
  const [isRegularOpen, setIsRegularOpen] = useState(false);
  const [isKensaOpen, setIsKensaOpen] = useState(false);
  const [isSearchOpen, setIsSearchOpen] = useState(false);
  const [isDeleteSelectedOpen, setIsDeleteSelectedOpen] = useState(false);
  const [isCopySelectedOpen, setIsCopySelectedOpen] = useState(false);
  const [copyTargetVisitId, setCopyTargetVisitId] = useState<number | null>(
    null,
  );

  function doRegular() {
    setIsRegularOpen(true);
  }

  function doOtherKensa() {
    setIsKensaOpen(true);
  }
  function doOtherSearch() {
    setIsSearchOpen(true);
  }
  function doOtherDeleteSelected() {
    setIsDeleteSelectedOpen(true);
  }
  async function doOtherDeleteDuplicate() {
    const foundCodes = new Set<number>();
    const dupShinryouIds: number[] = [];

    visit.shinryouList.forEach((s) => {
      const code = s.shinryoucode;
      if (foundCodes.has(code)) {
        dupShinryouIds.push(s.shinryouId);
      } else {
        foundCodes.add(code);
      }
    });

    if (dupShinryouIds.length > 0) {
      await Promise.all(
        dupShinryouIds.map((shinryouId) => deleteShinryou(shinryouId)),
      );
      await dispatch({ type: "reload-visit", visitId: visit.visitId });
    }
  }
  function doOtherCopySelected() {
    const targetId = getTargetVisitId(examState);
    if (targetId === 0) {
      window.alert("コピー先をみつけられません。");
      return;
    }
    setCopyTargetVisitId(targetId);
    setIsCopySelectedOpen(true);
  }
  async function doOtherCopyAll() {
    const targetId = getTargetVisitId(examState);
    if (targetId === 0) {
      window.alert("コピー先をみつけられません。");
      return;
    }
    try {
      const targetVisit = await apiGet<Visit>("get-visit", {
        "visit-id": targetId,
      });
      const at = targetVisit.visitedAt.slice(0, 10);
      const resolvedCodes = await Promise.all(
        visit.shinryouList.map(async (s) => {
          return (
            (await apiGet<number | null>("resolve-shinryoucode", {
              shinryoucode: s.shinryoucode,
              at,
            })) ?? 0
          );
        }),
      );
      const shinryoucodes = resolvedCodes.filter((code) => code > 0);
      if (shinryoucodes.length > 0) {
        await batchEnterShinryou(shinryoucodes, { "visit-id": targetId });
        await dispatch({ type: "reload-visit", visitId: targetId });
      }
      const errors = await checkForRcptVisits([targetId]);
      await dispatch({
        type: "update-rcpt-check",
        visitId: targetId,
        modifier: () => errors,
      });
    } catch (ex) {
      const message = ex instanceof Error ? ex.message : String(ex);
      window.alert(message);
    }
  }

  return (
    <>
      <div className="flex items-center gap-3">
        <AppLink onClick={() => doRegular()}>[診療行為]</AppLink>
        <AppMenu
          side="bottom"
          align="start"
          items={[
            { label: "検査", onClick: doOtherKensa },
            { label: "検索入力", onClick: doOtherSearch },
            { label: "選択削除", onClick: doOtherDeleteSelected },
            { label: "重複削除", onClick: () => void doOtherDeleteDuplicate() },
            { label: "選択コピー", onClick: doOtherCopySelected },
            { label: "全部コピー", onClick: () => void doOtherCopyAll() },
          ]}
          trigger={
            <button type="button" className={appLinkVariants()}>
              その他
            </button>
          }
        />
      </div>
      <RegularDialog
        isOpen={isRegularOpen}
        onClose={() => setIsRegularOpen(false)}
        visit={visit}
        onEnter={async (visitId) => {
          await dispatch({ type: "reload-visit", visitId });
          onDone();
        }}
      />
      <KensaDialog
        isOpen={isKensaOpen}
        onClose={() => setIsKensaOpen(false)}
        visit={visit}
        kensa={kensaNames}
        onEnter={async (visitId) => {
          await dispatch({ type: "reload-visit", visitId });
          onDone();
        }}
      />
      <SearchDialog
        isOpen={isSearchOpen}
        onClose={() => setIsSearchOpen(false)}
        visit={visit}
        onEnter={async (visitId) => {
          await dispatch({ type: "reload-visit", visitId });
          onDone();
        }}
      />
      <DeleteSelectedDialog
        isOpen={isDeleteSelectedOpen}
        onClose={() => setIsDeleteSelectedOpen(false)}
        visit={visit}
        onEnter={async (visitId) => {
          await dispatch({ type: "reload-visit", visitId });
          onDone();
        }}
      />
      {copyTargetVisitId != null ? (
        <CopySelectedDialog
          isOpen={isCopySelectedOpen}
          onClose={() => setIsCopySelectedOpen(false)}
          targetVisitId={copyTargetVisitId}
          shinryouList={visit.shinryouList}
          onEnter={async (visitId) => {
            await dispatch({ type: "reload-visit", visitId });
          }}
        />
      ) : null}
    </>
  );
}
