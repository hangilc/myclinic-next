"use client";

import AppDialog from "@/components/ui-app/AppDialog";
import AppButton from "@/components/ui-app/AppButton";
import { formatDiffValue, type FieldDiff } from "./conflict";

interface ConflictDialogProps {
  isOpen: boolean;
  diffs: FieldDiff[];
  onAcceptExternal: () => void;
  onForceOverwrite: () => void;
  onCancel: () => void;
}

// Shown when a form's update detects that the underlying record has been
// changed externally since the form was opened. Lets the user pick:
//   - 「外部の値を採用」: discard local edits and reload external record
//   - 「強制的に上書き」: overwrite the external record with local edits
//   - 「キャンセル」: do nothing, keep editing
export default function ConflictDialog({
  isOpen,
  diffs,
  onAcceptExternal,
  onForceOverwrite,
  onCancel,
}: ConflictDialogProps) {
  return (
    <AppDialog
      open={isOpen}
      onClose={onCancel}
      title="外部更新との競合"
      className="max-w-lg text-base leading-[1.4]"
      footer={
        <>
          <AppButton size="sm" variant="outline" onClick={onCancel}>
            キャンセル
          </AppButton>
          <AppButton size="sm" variant="outline" onClick={onAcceptExternal}>
            外部の値を採用
          </AppButton>
          <AppButton size="sm" variant="danger" onClick={onForceOverwrite}>
            強制的に上書き
          </AppButton>
        </>
      }
    >
      <div className="flex flex-col gap-3">
        <div>
          このレコードは、編集中に他のアプリから更新されたようです。
          以下の項目が編集開始時と異なります。
        </div>
        <div className="grid grid-cols-[auto_1fr_1fr_1fr] gap-2 items-center border border-gray-200 rounded-md p-2">
          <div className="font-bold">項目</div>
          <div className="font-bold">編集開始時</div>
          <div className="font-bold">外部の最新値</div>
          <div className="font-bold">あなたの編集</div>
          {diffs.map((d) => (
            <div key={d.field} className="contents">
              <div>{d.label}</div>
              <div>{formatDiffValue(d.original)}</div>
              <div className="text-[#c05621]">{formatDiffValue(d.external)}</div>
              <div className="text-[#2b6cb0]">{formatDiffValue(d.yourEdit)}</div>
            </div>
          ))}
        </div>
        <div className="text-sm text-gray-600">
          「外部の値を採用」を選ぶと編集内容は破棄されます。
          「強制的に上書き」を選ぶと外部の更新内容が失われます。
        </div>
      </div>
    </AppDialog>
  );
}
