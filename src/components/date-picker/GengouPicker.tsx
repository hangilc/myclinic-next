import { useState, useMemo, useRef, type ReactNode } from "react";
import {
  GengouList,
  type Gengou,
  warekiOf,
  warekiToYear,
  nenRangeOfGengou,
} from "@/lib/wareki";
import { Check, X } from "lucide-react";
import { useDatePickerContext } from "./DatePicker";
import { cn } from "@/lib/utils";
import AppInput from "@/components/ui-app/AppInput";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";

function range(start: number, end: number): number[] {
  const r: number[] = [];
  for (let i = start; i < end; i++) r.push(i);
  return r;
}

function IconButton({ onClick, children }: { onClick: () => void; children: ReactNode }) {
  return (
    <span
      onClick={onClick}
      className="cursor-pointer select-none inline-flex items-center"
    >
      {children}
    </span>
  );
}

export default function GengouPicker() {
  const ctx = useDatePickerContext();
  const [open, setOpen] = useState(false);
  const { gengou: curGengou, nen: curNen } = warekiOf(
    ctx.yearMonth.year, ctx.yearMonth.month, 1
  );
  const [selectedGengou, setSelectedGengou] = useState<Gengou | "seireki">(curGengou);
  const gengouList = GengouList.slice(0, 4);

  const nenValues = useMemo(() => {
    if (selectedGengou === "seireki") return [];
    const [start, end] = nenRangeOfGengou(selectedGengou);
    return range(start, end + 1);
  }, [selectedGengou]);

  function handleSelect(year: number) {
    setOpen(false);
    ctx.setYearMonth((prev) => ({ ...prev, year }));
  }

  return (
    <Popover
      open={open}
      onOpenChange={(o) => {
        setOpen(o);
        if (o) setSelectedGengou(curGengou);
      }}
    >
      <PopoverTrigger
        render={
          <button
            type="button"
            className="text-[#2b6cb0] select-none cursor-pointer leading-none"
          >
            {curGengou.name}{curNen}年
          </button>
        }
      />
      <PopoverContent align="start" className="w-auto p-2">
        <div className="flex justify-end mb-1">
          <IconButton onClick={() => setOpen(false)}>
            <X size={16} color="#9ca3af" />
          </IconButton>
        </div>
        <div className="grid grid-cols-[auto_300px] gap-x-3 gap-y-0">
          <div>
            {gengouList.map((g) => (
              <div
                key={g.name}
                className={cn(
                  "cursor-pointer select-none",
                  selectedGengou !== "seireki" && selectedGengou.name === g.name
                    ? "font-bold"
                    : "font-normal"
                )}
                onClick={() => setSelectedGengou(g)}
              >
                {g.name}
              </div>
            ))}
            <div
              className={cn(
                "cursor-pointer select-none mt-3",
                selectedGengou === "seireki" ? "font-bold" : "font-normal"
              )}
              onClick={() => setSelectedGengou("seireki")}
            >
              西暦
            </div>
          </div>
          <div>
            {selectedGengou !== "seireki" && (
              <NenSelector
                nenValues={nenValues}
                curNen={selectedGengou.name === curGengou.name ? curNen : null}
                onSelect={(nen) => handleSelect(warekiToYear(selectedGengou, nen))}
              />
            )}
            {selectedGengou === "seireki" && (
              <SeirekiYearSelector onSelect={handleSelect} />
            )}
          </div>
        </div>
      </PopoverContent>
    </Popover>
  );
}

function NenSelector({ nenValues, curNen, onSelect }: {
  nenValues: number[];
  curNen: number | null;
  onSelect: (nen: number) => void;
}) {
  return (
    <div>
      {nenValues.map((nen) => (
        <span
          key={nen}
          className={cn(
            "inline-block p-1 cursor-pointer select-none w-[30px] text-center",
            nen === curNen && "bg-gray-200"
          )}
          onClick={() => onSelect(nen)}
        >
          {nen}
        </span>
      ))}
    </div>
  );
}

function SeirekiYearSelector({ onSelect }: { onSelect: (year: number) => void }) {
  const [error, setError] = useState("");
  const [inputValue, setInputValue] = useState("");
  const inputRef = useRef<HTMLInputElement>(null);

  return (
    <div className="select-none">
      {error && (
        <div className="p-2 border border-[#e53e3e] text-[#e53e3e] my-2">
          {error}
        </div>
      )}
      <div className="flex items-center">
        <AppInput
          autoFocus
          type="text"
          value={inputValue}
          onChange={(e) => setInputValue(e.target.value)}
          ref={inputRef}
          size="sm"
          className="w-20 mr-1.5"
        />
        <IconButton onClick={() => {
          const year = parseInt(inputValue);
          if (isNaN(year)) {
            setError("入力が数値でありません。");
            return;
          }
          onSelect(year);
        }}>
          <Check size={18} />
        </IconButton>
        <IconButton onClick={() => {
          setInputValue("");
          setError("");
          inputRef.current?.focus();
        }}>
          <X size={18} color="#9ca3af" />
        </IconButton>
      </div>
    </div>
  );
}
