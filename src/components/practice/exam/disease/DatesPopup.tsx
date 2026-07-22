import { useState } from "react";
import { List } from "lucide-react";
import { DateWrapper } from "@/lib/date-wrapper";
import { listVisitByPatientReverse } from "@/lib/api";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";

// Heroicons-style list icon → label is FormatDate.f1 ("令和8年5月26日（火）").
function f1(d: DateWrapper): string {
  return `${d.getGengou()}${d.getNen()}年${d.getMonth()}月${d.getDay()}日（${d.getYoubi()}）`;
}

export default function DatesPopup({
  patientId,
  onSelect,
}: {
  patientId: number;
  onSelect: (date: DateWrapper) => void;
}) {
  const [open, setOpen] = useState(false);
  const [dates, setDates] = useState<DateWrapper[]>([]);

  async function loadDates() {
    if (patientId <= 0) {
      setDates([]);
      return;
    }
    const visits = await listVisitByPatientReverse(patientId, 0, 10);
    const seen = new Set<string>();
    const next: DateWrapper[] = [];
    for (const v of visits) {
      const sql = v.visitedAt.substring(0, 10);
      if (seen.has(sql)) continue;
      seen.add(sql);
      next.push(DateWrapper.from(sql));
    }
    setDates(next);
  }

  return (
    <Popover
      open={open}
      onOpenChange={(nextOpen) => {
        setOpen(nextOpen);
        if (nextOpen) void loadDates();
      }}
    >
      <PopoverTrigger
        render={
          <button
            type="button"
            className="relative -top-px cursor-pointer select-none"
          >
            <List size={16} color="#2d3748" />
          </button>
        }
      />
      <PopoverContent align="start" className="w-auto border border-gray-400 rounded-md p-2">
        {dates.length === 0 ? (
          <div className="text-sm text-gray-500">受診歴がありません</div>
        ) : (
          dates.map((d) => (
            <div
              key={d.asSqlDate()}
              className="cursor-pointer text-sm py-0.5 hover:bg-gray-100"
              onClick={() => {
                setOpen(false);
                onSelect(d);
              }}
            >
              {f1(d)}
            </div>
          ))
        )}
      </PopoverContent>
    </Popover>
  );
}
