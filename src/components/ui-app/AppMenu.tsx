"use client";

import type { ReactElement } from "react";
import { cn } from "@/lib/utils";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  ContextMenu,
  ContextMenuContent,
  ContextMenuItem,
  ContextMenuTrigger,
} from "@/components/ui/context-menu";

export interface AppMenuItem {
  label: string;
  onClick: () => void;
  disabled?: boolean;
}

// Mirrors the shared Chakra `DateContextMenu` styling: blue.600 text, md size,
// normal weight, min width 8rem.
const itemClass =
  "text-[#2b6cb0] text-base font-normal whitespace-nowrap pt-1 pb-0.5 leading-tight";

interface AppMenuProps {
  /**
   * Element used as the trigger (Base UI `render` — the `asChild` equivalent).
   * Must be a native `<button>` for AppMenu (Base UI expects button semantics).
   */
  trigger: ReactElement;
  items: AppMenuItem[];
  side?: "top" | "bottom" | "left" | "right";
  align?: "start" | "center" | "end";
  /** Called when the menu opens/closes (e.g. to lazy-load items on open). */
  onOpenChange?: (open: boolean) => void;
  /** Extra classes merged onto each menu item (e.g. `text-sm` for a denser menu). */
  itemClassName?: string;
}

/** Click-triggered dropdown menu (replaces MenuRoot + MenuTrigger + DateContextMenu). */
export function AppMenu({
  trigger,
  items,
  side = "bottom",
  align = "end",
  onOpenChange,
  itemClassName,
}: AppMenuProps) {
  return (
    <DropdownMenu onOpenChange={onOpenChange}>
      <DropdownMenuTrigger render={trigger} />
      <DropdownMenuContent
        side={side}
        align={align}
        className="w-auto min-w-32 ring-gray-400"
      >
        {items.map((item, i) => (
          <DropdownMenuItem
            key={i}
            onClick={item.onClick}
            disabled={item.disabled}
            className={cn(itemClass, itemClassName)}
          >
            {item.label}
          </DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

/** Right-click context menu (replaces MenuRoot + MenuContextTrigger + DateContextMenu). */
export function AppContextMenu({
  trigger,
  items,
}: {
  trigger: ReactElement;
  items: AppMenuItem[];
}) {
  return (
    <ContextMenu>
      <ContextMenuTrigger render={trigger} />
      <ContextMenuContent className="min-w-32">
        {items.map((item, i) => (
          <ContextMenuItem key={i} onClick={item.onClick} className={itemClass}>
            {item.label}
          </ContextMenuItem>
        ))}
      </ContextMenuContent>
    </ContextMenu>
  );
}
