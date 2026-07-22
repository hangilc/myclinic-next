"use client";

import { useState } from "react";
import SelectPatientMenu from "@/components/practice/exam/header-buttons/SelectPatientMenu";
import SearchShohouSampleDialog from "@/components/practice/exam/SearchShohouSampleDialog";
import GlobalSearchDialog from "@/components/practice/exam/GlobalSearchDialog";
import AppButton from "@/components/ui-app/AppButton";

interface HeaderButtonsProps {
  onShowAppoints: () => void;
  onShowPatientsByDate: () => void;
  onToggleLabResult: () => void;
}

export default function HeaderButtons({ onShowAppoints, onShowPatientsByDate, onToggleLabResult }: HeaderButtonsProps) {
  const [showShohouSample, setShowShohouSample] = useState(false);
  const [showGlobalSearch, setShowGlobalSearch] = useState(false);

  function handleSecondLogin() {
    const authUrl =
      "https://hpkicardless-clientadapter-server:3000/auth/login?secondarycert-id=main";
    window.open(authUrl, "_blank");
  }

  return (
    <>
      <SelectPatientMenu onShowAppoints={onShowAppoints} onShowPatientsByDate={onShowPatientsByDate} />
      <AppButton size="sm" variant="default" onClick={() => setShowShohouSample(true)}>
        登録薬剤
      </AppButton>
      <SearchShohouSampleDialog
        isOpen={showShohouSample}
        onClose={() => setShowShohouSample(false)}
      />
      <AppButton size="sm" variant="default" onClick={() => setShowGlobalSearch(true)}>
        全文検索
      </AppButton>
      <GlobalSearchDialog
        isOpen={showGlobalSearch}
        onClose={() => setShowGlobalSearch(false)}
      />
      <AppButton size="sm" variant="default" onClick={onToggleLabResult}>
        検査結果
      </AppButton>
      <AppButton size="sm" variant="default" onClick={handleSecondLogin}>
        セカンドログイン
      </AppButton>
    </>
  );
}
