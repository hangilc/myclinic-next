"use client";

import { useState } from "react";
import AppDialog from "@/components/ui-app/AppDialog";
import AppButton from "@/components/ui-app/AppButton";
import AppInput from "@/components/ui-app/AppInput";

interface AuxSettingDialogProps {
  settingName: string;
  auxSetting: { dx: number; dy: number; scale: number };
  onSave: (aux: { dx: number; dy: number; scale: number }) => void;
  onCancel: () => void;
}

export default function AuxSettingDialog({
  settingName,
  auxSetting,
  onSave,
  onCancel,
}: AuxSettingDialogProps) {
  const [dx, setDx] = useState(String(auxSetting.dx));
  const [dy, setDy] = useState(String(auxSetting.dy));
  const [scale, setScale] = useState(String(auxSetting.scale));

  function handleEnter() {
    const dxVal = parseFloat(dx);
    const dyVal = parseFloat(dy);
    const scaleVal = parseFloat(scale);
    if (isNaN(dxVal) || isNaN(dyVal) || isNaN(scaleVal)) {
      alert("数値を入力してください。");
      return;
    }
    onSave({ dx: dxVal, dy: dyVal, scale: scaleVal });
  }

  return (
    <AppDialog
      open={true}
      onClose={onCancel}
      title={`補助設定：${settingName}`}
      className="max-w-sm"
      footer={
        <>
          <AppButton size="sm" onClick={handleEnter}>
            入力
          </AppButton>
          <AppButton size="sm" variant="outline" onClick={onCancel}>
            キャンセル
          </AppButton>
        </>
      }
    >
      <div className="flex flex-col gap-3">
        <div className="flex items-center gap-2">
          <div className="text-sm min-w-[6em]">dx (mm)</div>
          <AppInput size="sm" value={dx} onChange={(e) => setDx(e.target.value)} />
        </div>
        <div className="flex items-center gap-2">
          <div className="text-sm min-w-[6em]">dy (mm)</div>
          <AppInput size="sm" value={dy} onChange={(e) => setDy(e.target.value)} />
        </div>
        <div className="flex items-center gap-2">
          <div className="text-sm min-w-[6em]">scale</div>
          <AppInput size="sm" value={scale} onChange={(e) => setScale(e.target.value)} />
        </div>
      </div>
    </AppDialog>
  );
}
