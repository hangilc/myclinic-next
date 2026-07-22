"use client";

import { useState } from "react";
import RecentVisitsDialog from "@/components/practice/exam/RecentVisitsDialog";
import SearchByPhoneDialog from "@/components/practice/exam/SearchByPhoneDialog";
import SelectPatientBySearchDialog from "@/components/practice/exam/SelectPatientBySearchDialog";
import SelectRegisteredPatientDialog from "@/components/practice/exam/SelectRegisteredPatientDialog";
import { AppMenu, type AppMenuItem } from "@/components/ui-app/AppMenu";
import { appButtonVariants } from "@/components/ui-app/AppButton";
import { cn } from "@/lib/utils";

interface SelectPatientMenuProps {
  onShowAppoints: () => void;
  onShowPatientsByDate: () => void;
}

export default function SelectPatientMenu({ onShowAppoints, onShowPatientsByDate }: SelectPatientMenuProps) {
  const [registeredOpen, setRegisteredOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [recentOpen, setRecentOpen] = useState(false);
  const [phoneOpen, setPhoneOpen] = useState(false);

  const items: AppMenuItem[] = [
    { label: "受付患者選択", onClick: () => setRegisteredOpen(true) },
    { label: "患者検索", onClick: () => setSearchOpen(true) },
    { label: "最近の診察", onClick: () => setRecentOpen(true) },
    { label: "予約患者", onClick: onShowAppoints },
    { label: "日付別", onClick: onShowPatientsByDate },
    { label: "電話番号", onClick: () => setPhoneOpen(true) },
  ];

  return (
    <>
      <AppMenu
        side="bottom"
        align="start"
        items={items}
        trigger={
          <button
            type="button"
            className={cn(appButtonVariants({ variant: "outline", size: "sm" }), "border-gray-400")}
          >
            患者選択
          </button>
        }
      />

      <SelectRegisteredPatientDialog
        isOpen={registeredOpen}
        onClose={() => setRegisteredOpen(false)}
      />
      <SelectPatientBySearchDialog
        isOpen={searchOpen}
        onClose={() => setSearchOpen(false)}
      />
      <RecentVisitsDialog
        isOpen={recentOpen}
        onClose={() => setRecentOpen(false)}
      />
      <SearchByPhoneDialog
        isOpen={phoneOpen}
        onClose={() => setPhoneOpen(false)}
      />
    </>
  );
}
