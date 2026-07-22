"use client";

import { Checkbox as CheckboxPrimitive } from "@base-ui/react/checkbox";
import { useId, type ReactNode } from "react";
import { Checkbox } from "@/components/ui/checkbox";
import { cn } from "@/lib/utils";

export type AppCheckboxProps = Omit<
  CheckboxPrimitive.Root.Props,
  "onCheckedChange" | "children"
> & {
  children: ReactNode;
  // Keep Chakra's object-shaped detail so existing callers stay unchanged.
  onCheckedChange?: (details: { checked: boolean }) => void;
};

export default function AppCheckbox({
  children,
  className,
  onCheckedChange,
  ...rest
}: AppCheckboxProps) {
  const id = useId();
  return (
    <div className={cn("flex items-center gap-1", className)}>
      <Checkbox
        id={id}
        className="border-gray-600"
        onCheckedChange={(checked) => onCheckedChange?.({ checked })}
        {...rest}
      />
      <label
        htmlFor={id}
        className="text-sm font-normal cursor-pointer select-none"
      >
        {children}
      </label>
    </div>
  );
}
