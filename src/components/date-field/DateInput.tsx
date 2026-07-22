"use client";

import { useState, useEffect, type ComponentProps } from "react";
import { DateWrapper } from "@/lib/date-wrapper";
import AppInput from "@/components/ui-app/AppInput";
import { warekiToYear, findGengouByAlpha } from "@/lib/wareki";

export interface DateInputProps
  extends Omit<ComponentProps<"input">, "value" | "onChange" | "size"> {
  date: DateWrapper;
  onChange: (newValue: DateWrapper) => void;
  onCancel: () => void;
  onEnter?: () => void;
}

function formatWareki(d: DateWrapper): string {
  return d.render((f) => `${f.gengouAlpha[0]}${f.nen}.${f.month}.${f.day}`);
}

function parseWareki(s: string): DateWrapper | null {
  const m = s.match(/^([A-Za-z]?)(\d+)\.(\d+)\.(\d+)$/);
  if (!m) return null;
  const month = parseInt(m[3]);
  const day = parseInt(m[4]);
  if (month < 1 || month > 12 || day < 1 || day > 31) return null;
  if (m[1]) {
    const gengou = findGengouByAlpha(m[1]);
    if (!gengou) return null;
    const nen = parseInt(m[2]);
    if (nen < 1) return null;
    const year = warekiToYear(gengou, nen);
    return DateWrapper.fromYearMonthDay(year, month, day);
  } else {
    const year = parseInt(m[2])
    if( isNaN(year) ){
        return null;
    }
    return DateWrapper.fromYearMonthDay(year, month, day);
  }
}

export function DateInput({
  date,
  onChange,
  onCancel,
  onEnter,
  className,
  ...inputProps
}: DateInputProps) {
  const [text, setText] = useState(() => formatWareki(date));

  useEffect(() => {
    setText(formatWareki(date));
  }, [date]);

  function handleChange() {
    const parsed = parseWareki(text);
    if (parsed) {
      onChange(parsed);
    } else {
      setText(formatWareki(date));
    }
  }

  return (
    <AppInput
      value={text}
      onFocus={(e) => e.target.select()}
      onChange={(e) => {
        setText(e.target.value);
        const parsed = parseWareki(e.target.value);
        if (parsed) {
          onChange(parsed);
        }
      }}
      onKeyDown={(e) => {
        if (e.key === "Enter") {
          if (onEnter) {
            handleChange();
            onEnter();
          } else {
            handleChange();
          }
        } else if (e.key === "Escape") {
          onCancel();
        }
      }}
      size="sm"
      className={`w-[7em] ${className ?? ""}`}
      {...inputProps}
    />
  );
}
