import {
  createContext,
  useContext,
  useState,
  useMemo,
  type ReactNode,
} from "react";
import { DateWrapper } from "@/lib/date-wrapper";
import { cn } from "@/lib/utils";
import Header from "./Top";
import Bottom from "./Bottom";

// ── Toolkit (calendar grid logic) ──────────────────────────────

type DayItem = {
  kind: "pre" | "current" | "post";
  day: number;
};

export type YearMonth = {
  year: number;
  month: number;
};

const daysOfWeek = ["日", "月", "火", "水", "木", "金", "土"];

function computeWeekItems(year: number, month: number): DayItem[][] {
  const firstDay = DateWrapper.fromYearMonthDay(year, month, 1);
  let numPre = firstDay.getDayOfWeek();
  if (numPre < 0) numPre += 7;
  // If the month starts on Sunday, prepend a full week of the previous month
  // so the user can still navigate into it.
  if (numPre === 0) numPre = 7;
  const lastDay = firstDay.incMonth(1).incDay(-1);
  let numPost = 7 - (lastDay.getDayOfWeek() + 1);
  // Likewise, if the month ends on Saturday, append a full week of the next
  // month.
  if (numPost === 0) numPost = 7;
  const items: DayItem[] = [
    ...listPre(firstDay.incDay(-1).getDay(), numPre),
    ...listCurrent(lastDay.getDay()),
    ...listPost(numPost),
  ];
  return splitBySeven(items);
}

function listPre(lastDay: number, count: number): DayItem[] {
  const result: DayItem[] = [];
  for (let i = 0; i < count; i++) {
    result.unshift({ kind: "pre", day: lastDay - i });
  }
  return result;
}

function listCurrent(lastDay: number): DayItem[] {
  const result: DayItem[] = [];
  for (let i = 1; i <= lastDay; i++) {
    result.push({ kind: "current", day: i });
  }
  return result;
}

function listPost(count: number): DayItem[] {
  const result: DayItem[] = [];
  for (let i = 1; i <= count; i++) {
    result.push({ kind: "post", day: i });
  }
  return result;
}

function splitBySeven(arr: DayItem[]): DayItem[][] {
  const result: DayItem[][] = [];
  for (let i = 0; i < arr.length; i += 7) {
    result.push(arr.slice(i, i + 7));
  }
  return result;
}

// ── Context ────────────────────────────────────────────────────

interface DatePickerContextType {
  anchor: DateWrapper;
  setAnchor: (value: DateWrapper) => void;
  yearMonth: YearMonth;
  setYearMonth: React.Dispatch<React.SetStateAction<YearMonth>>;
  weekItems: DayItem[][];
  incMonth: () => void;
  decMonth: () => void;
}

const DatePickerContext = createContext<DatePickerContextType | null>(null);

export function useDatePickerContext(): DatePickerContextType {
  const ctx = useContext(DatePickerContext);
  if (!ctx) throw new Error("DatePickerContext not found");
  return ctx;
}

// ── Composable sub-components ──────────────────────────────────

export function Root({ children, anchor: initialAnchor }: { children: ReactNode; anchor: DateWrapper }) {
  const [anchor, setAnchor] = useState(initialAnchor);
  const [yearMonth, setYearMonth] = useState<YearMonth>({
    year: initialAnchor.getYear(),
    month: initialAnchor.getMonth(),
  });
  const weekItems = useMemo(
    () => computeWeekItems(yearMonth.year, yearMonth.month),
    [yearMonth]
  );
  function changeMonth(n: number) {
    setYearMonth((prev) => {
      const d = DateWrapper.fromYearMonthDay(prev.year, prev.month, 1).incMonth(n);
      return { year: d.getYear(), month: d.getMonth() };
    });
  }
  const value = useMemo(
    () => ({
      anchor,
      setAnchor,
      yearMonth,
      setYearMonth,
      weekItems,
      incMonth: () => changeMonth(1),
      decMonth: () => changeMonth(-1),
    }),
    [anchor, yearMonth, weekItems]
  );
  return (
    <DatePickerContext.Provider value={value}>
      {children}
    </DatePickerContext.Provider>
  );
}

// ── Days grid ──────────────────────────────────────────────────

export function DaysOfWeek() {
  return (
    <>
      {daysOfWeek.map((dow) => (
        <div
          key={dow}
          className={cn(
            "inline-block text-center p-1 m-1",
            dow === "日" ? "text-[#e53e3e]" : dow === "土" ? "text-[#38a169]" : ""
          )}
        >
          {dow}
        </div>
      ))}
    </>
  );
}

export function DaysPanel({ onEnter }: { onEnter: (value: DateWrapper) => void }) {
  const ctx = useDatePickerContext();
  const anchorDay = useMemo(() => {
    const { year, month } = ctx.yearMonth;
    if (year === ctx.anchor.getYear() && month === ctx.anchor.getMonth()) {
      return ctx.anchor.getDay();
    }
    return 0;
  }, [ctx.yearMonth, ctx.anchor]);

  return (
    <>
      {ctx.weekItems.map((week, wi) =>
        week.map((day, di) => {
          const isAnchor = anchorDay !== 0 && anchorDay === day.day && day.kind === "current";
          return (
            <div
              key={`${wi}-${di}`}
              className={cn(
                "inline-block cursor-pointer text-center p-0 m-0.5 select-none",
                isAnchor && "bg-gray-300",
                day.kind !== "current" && "text-gray-400"
              )}
              onClick={() => {
                const { year, month } = ctx.yearMonth;
                let value = DateWrapper.fromYearMonthDay(year, month, 1);
                if (day.kind === "pre") {
                  value = value.incMonth(-1);
                } else if (day.kind === "post") {
                  value = value.incMonth(1);
                }
                value = value.setDay(day.day);
                ctx.setAnchor(value);
                onEnter(value);
              }}
            >
              {day.day}
            </div>
          );
        })
      )}
    </>
  );
}

// ── Composed panels ────────────────────────────────────────────

export function DatePickerPanel({ onEnter, anchor, onCancel }: {
  onEnter: (value: DateWrapper) => void;
  anchor: DateWrapper;
  onCancel?: () => void;
}) {
  return (
    <Root anchor={anchor}>
      <div className="p-2">
        <Header onCancel={onCancel ?? (() => {})} />
        <div className="grid grid-cols-7">
          <DaysOfWeek />
          <DaysPanel onEnter={onEnter} />
        </div>
        <Bottom />
      </div>
    </Root>
  );
}

export default DatePickerPanel;
