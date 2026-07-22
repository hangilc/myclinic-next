"use client";

import { useState } from "react";
import { DateWrapper } from "@/lib/date-wrapper";
import AppButton from "@/components/ui-app/AppButton";
import AppInput from "@/components/ui-app/AppInput";
import AppLink from "@/components/ui-app/AppLink";

interface EditValidUptoPaneProps {
  initialValue: string | undefined;
  onEnter: (value: string | undefined) => void;
  onCancel: () => void;
}

export default function EditValidUptoPane({
  initialValue,
  onEnter,
  onCancel,
}: EditValidUptoPaneProps) {
  const [dateStr, setDateStr] = useState(() => {
    if (!initialValue) return "";
    const dw = DateWrapper.fromOnshiDate(initialValue);
    return dw.asSqlDate();
  });

  function handleEnter() {
    if (dateStr === "") {
      onEnter(undefined);
    } else {
      const dw = DateWrapper.fromSqlDate(dateStr);
      onEnter(dw.asOnshiDate());
    }
  }

  function handleDelete() {
    onEnter(undefined);
  }

  return (
    <div>
      <div className="font-bold mb-1.5">
        有効期限
      </div>
      <div>
        <AppInput
          type="date"
          size="sm"
          className="w-[180px]"
          value={dateStr}
          onChange={(e) => setDateStr(e.target.value)}
        />
      </div>
      <div className="mt-2.5 flex items-center gap-1.5">
        {initialValue && (
          <AppLink onClick={handleDelete}>
            削除
          </AppLink>
        )}
        <AppButton size="sm" onClick={handleEnter}>
          入力
        </AppButton>
        <AppButton size="sm" variant="outline" onClick={onCancel}>
          キャンセル
        </AppButton>
      </div>
    </div>
  );
}
