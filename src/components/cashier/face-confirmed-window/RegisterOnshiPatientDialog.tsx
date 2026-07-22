"use client";

import { useState } from "react";
import { enterPatient } from "@/lib/api";
import type { Patient } from "@/lib/models/patient";
import { OnshiPatient } from "@/lib/onshi/face-confirm-window";
import AppDialog from "@/components/ui-app/AppDialog";
import AppButton from "@/components/ui-app/AppButton";
import AppInput from "@/components/ui-app/AppInput";

interface RegisterOnshiPatientDialogProps {
  isOpen: boolean;
  onshiPatient: OnshiPatient;
  onClose: () => void;
  onEntered: (patient: Patient) => void;
}

export default function RegisterOnshiPatientDialog({
  isOpen,
  onshiPatient,
  onClose,
  onEntered,
}: RegisterOnshiPatientDialogProps) {
  const [phone, setPhone] = useState("");
  const [error, setError] = useState<string | null>(null);

  async function doEnter() {
    const phoneInput = phone.trim();
    if (!phoneInput) {
      setError("電話番号が入力されていません。");
      return;
    }
    try {
      const tmpl = onshiPatient.toPatient();
      const entered = await enterPatient({ ...tmpl, phone: phoneInput });
      setError(null);
      onEntered(entered);
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    }
  }

  return (
    <AppDialog
      open={isOpen}
      onClose={onClose}
      title="新規患者登録"
      className="max-w-80"
      dismissible={false}
      hideClose
      footer={
        <>
          <AppButton size="sm" variant="primary" onClick={() => void doEnter()}>
            入力
          </AppButton>
          <AppButton size="sm" variant="outline" onClick={onClose}>
            キャンセル
          </AppButton>
        </>
      }
    >
      <div className="grid grid-cols-[auto_1fr] gap-2 items-center">
        <div>氏名</div>
        <div>{onshiPatient.fullName()}</div>
        <div>よみ</div>
        <div>{onshiPatient.fullYomi()}</div>
        <div>生年月日</div>
        <div>{onshiPatient.birthdayRep()}</div>
        <div>性別</div>
        <div>{onshiPatient.sex === "M" ? "男" : "女"}性</div>
        <div>住所</div>
        <div>{onshiPatient.address}</div>
        <div>
          電話番号
          <span className="text-[#c53030] ml-1">*</span>
        </div>
        <AppInput
          size="sm"
          value={phone}
          onChange={(e) => {
            setPhone(e.target.value);
            if (error) setError(null);
          }}
          autoFocus
        />
      </div>
      {error && (
        <div className="text-[#c53030] text-sm mt-2">{error}</div>
      )}
    </AppDialog>
  );
}
