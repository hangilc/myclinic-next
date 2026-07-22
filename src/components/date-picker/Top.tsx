import { ChevronLeft, ChevronRight, X } from "lucide-react";
import { useDatePickerContext } from "./DatePicker";
import GengouPicker from "./GengouPicker";
import { AppMenu, type AppMenuItem } from "@/components/ui-app/AppMenu";

function pad(n: number, width: number): string {
  return n.toString().padStart(width, "0");
}

// ── Month selector (dropdown) ──────────────────────────────────

function MonthPart() {
  const ctx = useDatePickerContext();
  const items: AppMenuItem[] = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12].map(
    (month) => ({
      label: String(month),
      onClick: () => ctx.setYearMonth((prev) => ({ ...prev, month })),
    })
  );

  return (
    <AppMenu
      side="bottom"
      align="start"
      items={items}
      trigger={
        <button
          type="button"
          className="text-[#2b6cb0] select-none cursor-pointer"
        >
          {pad(ctx.yearMonth.month, 2)}月
        </button>
      }
    />
  );
}

// ── Header (exported) ─────────────────────────────────────────

export default function Header({ onCancel }: { onCancel?: () => void }) {
  const ctx = useDatePickerContext();
  return (
    <div className="flex items-center gap-0.5 select-none">
      <GengouPicker />
      <MonthPart />
      <button
        type="button"
        className="relative -top-px cursor-pointer"
        onClick={ctx.decMonth}
      >
        <ChevronLeft size={18} />
      </button>
      <button
        type="button"
        className="relative -top-px cursor-pointer"
        onClick={ctx.incMonth}
      >
        <ChevronRight size={18} />
      </button>
      {onCancel && (
        <>
          <div className="flex-1" />
          <button
            type="button"
            className="text-gray-400 cursor-pointer"
            onClick={onCancel}
          >
            <X size={18} />
          </button>
        </>
      )}
    </div>
  );
}
