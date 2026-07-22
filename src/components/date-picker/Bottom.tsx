import { DateWrapper } from "@/lib/date-wrapper";
import { useDatePickerContext } from "./DatePicker";
import AppLink from "@/components/ui-app/AppLink";

export default function Bottom() {
  const ctx = useDatePickerContext();
  return (
    <div>
      <AppLink
        className="text-[#2b6cb0]"
        onClick={() => {
          const today = DateWrapper.today();
          ctx.setAnchor(today);
          ctx.setYearMonth({ year: today.getYear(), month: today.getMonth() });
        }}
      >
        今日
      </AppLink>
    </div>
  );
}
