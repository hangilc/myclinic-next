import { useState } from "react";
import { Calendar } from "lucide-react";
import { DateWrapper } from "@/lib/date-wrapper";
import { DateField } from "@/components/date-field/DateField";
import DatePickerPanel from "@/components/date-picker/DatePicker";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";

export type EditableDateVariant = "sm";

export default function EditableDate({
  date,
  onChange,
  variant,
}: {
  date: DateWrapper;
  onChange: (date: DateWrapper) => void;
  variant?: EditableDateVariant;
}) {
  const [pickerOpen, setPickerOpen] = useState(false);
  // variant="sm" → compact font; default → regular (md).
  const fontSize = variant === "sm" ? "sm" : "md";

  return (
    <div className="flex items-center gap-[3px]">
      <DateField date={date} onChange={onChange} fontSize={fontSize} />
      <Popover open={pickerOpen} onOpenChange={setPickerOpen}>
        <PopoverTrigger
          render={
            <button type="button" className="relative -top-px cursor-pointer">
              <Calendar size={16} color="#93c5fd" />
            </button>
          }
        />
        <PopoverContent align="start" className="w-auto p-2">
          <DatePickerPanel
            onEnter={(dw) => {
              setPickerOpen(false);
              onChange(dw);
            }}
            anchor={date}
            onCancel={() => setPickerOpen(false)}
          />
        </PopoverContent>
      </Popover>
    </div>
  );
}
