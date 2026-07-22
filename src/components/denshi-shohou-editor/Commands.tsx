import { ChevronDown, ChevronUp } from "lucide-react";
import AppButton from "@/components/ui-app/AppButton";

interface CommandsProps {
  onAdd: () => void;
  onEnter: () => void;
  onBatch: () => void;
  onSearch: () => void;
  onCancel: () => void;
  showSubCommands: boolean;
  onToggleSubCommands: () => void;
}

export default function Commands({
  onAdd,
  onEnter,
  onBatch,
  onSearch,
  onCancel,
  showSubCommands,
  onToggleSubCommands,
}: CommandsProps) {
  return (
    <div className="flex items-center gap-1">
      <AppButton size="xs" onClick={onAdd}>
        追加
      </AppButton>
      <AppButton size="xs" onClick={onEnter}>
        入力
      </AppButton>
      <AppButton size="xs" onClick={onBatch}>
        選択
      </AppButton>
      <AppButton size="xs" onClick={onSearch}>
        検索
      </AppButton>
      <AppButton size="xs" onClick={onCancel}>
        キャンセル
      </AppButton>
      {showSubCommands ? (
        <ChevronUp size={16} className="cursor-pointer" onClick={onToggleSubCommands} />
      ) : (
        <ChevronDown size={16} className="cursor-pointer" onClick={onToggleSubCommands} />
      )}
    </div>
  );
}
