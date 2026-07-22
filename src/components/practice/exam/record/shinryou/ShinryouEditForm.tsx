"use client";

import { deleteShinryou } from "@/lib/api";
import type { ShinryouEx } from "@/lib/models/shinryou-ex";
import AppButton from "@/components/ui-app/AppButton";
import AppLink from "@/components/ui-app/AppLink";

interface ShinryouEditFormProps {
  shinryou: ShinryouEx;
  onDeleted: () => void;
  onMemo: () => void;
  onCancel: () => void;
}

export default function ShinryouEditForm({
  shinryou,
  onDeleted,
  onMemo,
  onCancel,
}: ShinryouEditFormProps) {
  async function doDelete() {
    if (!window.confirm("この診療行為を削除していいですか？")) {
      return;
    }
    try {
      await deleteShinryou(shinryou.shinryouId);
      onDeleted();
    } catch (e) {
      const message = e instanceof Error ? e.message : "削除に失敗しました。";
      window.alert(message);
    }
  }

  return (
    <div className="border border-gray-400 p-2">
      <div className="flex flex-col gap-2">
        <div>{shinryou.master.name}</div>
        <div className="flex items-center gap-2">
          <AppButton size="xs" onClick={() => void doDelete()}>
            削除
          </AppButton>
          <AppLink className="text-sm" onClick={onMemo}>
            メモ
          </AppLink>
          <AppButton size="xs" variant="outline" onClick={onCancel}>
            キャンセル
          </AppButton>
        </div>
      </div>
    </div>
  );
}
