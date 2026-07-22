"use client";

import { Menu } from "lucide-react";
import { useState } from "react";

import AppButton from "@/components/ui-app/AppButton";
import AppLink from "@/components/ui-app/AppLink";
import { AppMenu, type AppMenuItem } from "@/components/ui-app/AppMenu";
import EventHistoryDialog from "./EventHistoryDialog";
import SearchAppointDialog from "./SearchAppointDialog";

interface TopRowProps {
  admin?: boolean;
  onMoveWeeks: (n: number) => void;
  onThisWeek: () => void;
  onFillAppointTimes: () => void | Promise<void>;
}

export default function TopRow({
  admin = false,
  onMoveWeeks,
  onThisWeek,
  onFillAppointTimes,
}: TopRowProps) {
  const [searchOpen, setSearchOpen] = useState(false);
  const [historyOpen, setHistoryOpen] = useState(false);

  const hamburgerItems: AppMenuItem[] = [];
  if (admin) {
    hamburgerItems.push({
      label: "予約枠わりあて",
      onClick: () => {
        void onFillAppointTimes();
      },
    });
  }
  hamburgerItems.push({
    label: "変更履歴",
    onClick: () => setHistoryOpen(true),
  });

  return (
    <div className="relative flex items-center justify-center gap-2 mb-2">
      <AppButton
        size="sm"
        variant="outline"
        className="border-gray-400"
        onClick={() => onMoveWeeks(-4)}
      >
        前の月
      </AppButton>
      <AppButton
        size="sm"
        variant="outline"
        className="border-gray-400"
        onClick={() => onMoveWeeks(-1)}
      >
        前の週
      </AppButton>
      <AppLink onClick={onThisWeek}>今週</AppLink>
      <AppButton
        size="sm"
        variant="outline"
        className="border-gray-400"
        onClick={() => onMoveWeeks(1)}
      >
        次の週
      </AppButton>
      <AppButton
        size="sm"
        variant="outline"
        className="border-gray-400"
        onClick={() => onMoveWeeks(4)}
      >
        次の月
      </AppButton>
      <div className="absolute right-0 top-1/2 -translate-y-1/2 inline-flex items-center gap-2 leading-none">
        <AppLink onClick={() => setSearchOpen(true)}>予約検索</AppLink>
        <AppMenu
          side="bottom"
          align="end"
          items={hamburgerItems}
          trigger={
            <button type="button" className="inline-flex cursor-pointer">
              <Menu size={18} />
            </button>
          }
        />
      </div>
      {searchOpen && (
        <SearchAppointDialog
          isOpen={searchOpen}
          onClose={() => setSearchOpen(false)}
        />
      )}
      {historyOpen && (
        <EventHistoryDialog
          isOpen={historyOpen}
          onClose={() => setHistoryOpen(false)}
        />
      )}
    </div>
  );
}
