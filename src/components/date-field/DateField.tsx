"use client";

import { useState, useRef } from "react";
import { DateWrapper } from "@/lib/date-wrapper";
import { CircleCheck, CircleX } from "lucide-react";
import { DateInput } from "./DateInput";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { cn } from "@/lib/utils";

export interface DateFieldProps {
  date: DateWrapper;
  formatter?: (d: DateWrapper) => string;
  onChange?: (newValue: DateWrapper) => void;
  /** Display font size for the trigger text. Default "md". */
  fontSize?: "sm" | "md";
  className?: string;
}

export function DateField({
  date,
  formatter,
  onChange,
  fontSize = "md",
  className,
}: DateFieldProps) {
  const [open, setOpen] = useState(false);
  const pendingRef = useRef<DateWrapper | null>(null);
  const fmt = formatter ?? defaultFormatter;

  function handleConfirm() {
    if (pendingRef.current) {
      onChange?.(pendingRef.current);
    }
    pendingRef.current = null;
    setOpen(false);
  }

  function handleCancel() {
    pendingRef.current = null;
    setOpen(false);
  }

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger
        render={
          <button
            type="button"
            className={cn(
              "cursor-pointer select-none leading-none text-left",
              fontSize === "sm" ? "text-sm" : "text-base",
              className
            )}
          >
            {fmt(date)}
          </button>
        }
      />
      <PopoverContent align="start" className="w-auto p-2">
        <div className="flex items-center gap-1">
          <DateInput
            date={date}
            onChange={(v) => {
              pendingRef.current = v;
            }}
            onCancel={handleCancel}
            onEnter={handleConfirm}
            autoFocus
          />
          <button type="button" className="cursor-pointer" onClick={handleConfirm}>
            <CircleCheck size={20} strokeWidth={1} />
          </button>
          <button type="button" className="cursor-pointer" onClick={handleCancel}>
            <CircleX size={20} strokeWidth={1} />
          </button>
        </div>
      </PopoverContent>
    </Popover>
  );
}

function defaultFormatter(d: DateWrapper): string {
  return d.render((f) => `${f.gengou}${f.nen}年${f.month}月${f.day}日`);
}
