"use client";

import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

interface AppSelectionItemProps {
  selected: boolean;
  onClick: () => void;
  className?: string;
  children: ReactNode;
}

/**
 * A clickable list row used for single-selection lists (e.g. dialogs). Renders
 * a `<div>` styled as a button; the selected row uses the `bg-gray-200`
 * highlight convention. Keyboard navigation is expected to be owned by the
 * parent container, so the item itself is not tab-focusable.
 */
export default function AppSelectionItem({
  selected,
  onClick,
  className,
  children,
}: AppSelectionItemProps) {
  return (
    <div
      role="button"
      tabIndex={-1}
      className={cn(
        "flex min-h-6 shrink-0 cursor-pointer items-center px-2 select-none",
        "hover:bg-gray-50",
        selected && "bg-gray-200 hover:bg-gray-200",
        className
      )}
      onClick={onClick}
    >
      {children}
    </div>
  );
}
