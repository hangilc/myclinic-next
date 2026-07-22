"use client";

import { useState } from "react";
import { useExamDispatch } from "@/components/practice/exam/exam-state";
import { updateShinryou } from "@/lib/api";
import type { ShinryouEx } from "@/lib/models/shinryou-ex";
import ShinryouEditForm from "@/components/practice/exam/record/shinryou/ShinryouEditForm";
import ShinryouMemoDialog from "@/components/practice/exam/record/shinryou/ShinryouMemoDialog";
import { ShinryouMemoWrapper } from "@/lib/wrappers/shinryou-memo-wrapper";
import { checkForRcptVisits } from "@/components/practice/rcpt-check/check";

// 自由文章コメントのコード。これ以外はコードも表示する。
const FREE_TEXT_COMMENT_CODE = 810000001;

interface ShinryouItemProps {
  shinryou: ShinryouEx;
}

export default function ShinryouItem({ shinryou }: ShinryouItemProps) {
  const [mode, setMode] = useState<"disp" | "edit">("disp");
  const [isMemoOpen, setIsMemoOpen] = useState(false);
  const dispatch = useExamDispatch();

  async function handleMemoEnter(memo: Record<string, unknown> | undefined) {
    await updateShinryou({
      shinryouId: shinryou.shinryouId,
      visitId: shinryou.visitId,
      shinryoucode: shinryou.shinryoucode,
      memo,
    });
    // reload-visit は rcptErrors をクリアするため、再読込後に請求チェックを
    // 再実行してエラー表示を最新化する（コメント削除時に再表示させる）。
    const visitId = shinryou.visitId;
    await dispatch({ type: "reload-visit", visitId });
    const errors = await checkForRcptVisits([visitId]);
    await dispatch({
      type: "update-rcpt-check",
      visitId,
      modifier: () => errors,
    });
  }

  if (mode === "edit") {
    return (
      <>
        <ShinryouEditForm
          shinryou={shinryou}
          onDeleted={() => {
            setMode("disp");
            void dispatch({ type: "reload-visit", visitId: shinryou.visitId });
          }}
          onMemo={() => setIsMemoOpen(true)}
          onCancel={() => setMode("disp")}
        />
        <ShinryouMemoDialog
          isOpen={isMemoOpen}
          onClose={() => setIsMemoOpen(false)}
          memo={shinryou.memo}
          onEnter={(memo) => void handleMemoEnter(memo)}
        />
      </>
    );
  }

  const comments = ShinryouMemoWrapper.from(shinryou.memo).getComments();

  return (
    <div className="cursor-pointer" onClick={() => setMode("edit")}>
      {shinryou.master.name}
      {comments.map((comment, i) => (
        <div key={i} className="pl-2 text-sm text-gray-400">
          {comment.code !== FREE_TEXT_COMMENT_CODE && (
            <span>［{comment.code}］</span>
          )}
          {comment.text}
        </div>
      ))}
    </div>
  );
}
