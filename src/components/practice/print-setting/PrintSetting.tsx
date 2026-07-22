"use client";

import { useEffect, useState } from "react";
import { printApi } from "@/lib/drawer/print-api";
import AuxSettingDialog from "./AuxSettingDialog";
import AppButton from "@/components/ui-app/AppButton";
import AppInput from "@/components/ui-app/AppInput";
import AppLink from "@/components/ui-app/AppLink";

export default function PrintSetting() {
  const [settings, setSettings] = useState<string[]>([]);
  const [newSettingInput, setNewSettingInput] = useState("");
  const [auxDialog, setAuxDialog] = useState<{
    settingName: string;
    auxSetting: { dx: number; dy: number; scale: number };
  } | null>(null);

  useEffect(() => {
    init();
  }, []);

  async function init() {
    const list = await printApi.listPrintSetting();
    setSettings(list);
  }

  async function doCreate() {
    const name = newSettingInput.trim();
    if (!name) return;
    await printApi.createPrintSetting(name);
    setNewSettingInput("");
    await init();
  }

  async function doDelete(setting: string) {
    if (!confirm(`印刷設定「${setting}」を削除しますか？`)) return;
    await printApi.deletePrintSetting(setting);
    await init();
  }

  async function doDetail(setting: string) {
    const detail = await printApi.getPrintSettingDetail(setting);
    alert(detail);
  }

  async function doChangeAux(setting: string) {
    const aux = await printApi.getPrintAuxSetting(setting);
    setAuxDialog({ settingName: setting, auxSetting: aux });
  }

  async function handleAuxSave(
    settingName: string,
    aux: { dx: number; dy: number; scale: number }
  ) {
    await printApi.setPrintAuxSetting(settingName, aux);
    setAuxDialog(null);
  }

  return (
    <div>
      <div className="flex flex-col gap-4">
        <div>
          <div className="text-sm font-bold mb-1">新規設定</div>
          <div className="flex items-center gap-2">
            <AppInput
              size="sm"
              value={newSettingInput}
              onChange={(e) => setNewSettingInput(e.target.value)}
              placeholder="設定名"
              className="max-w-[200px]"
            />
            <AppButton size="sm" onClick={() => void doCreate()}>
              作成
            </AppButton>
          </div>
        </div>

        <div>
          <div className="text-sm font-bold mb-1">設定一覧</div>
          <div className="flex flex-col gap-1">
            {settings.map((setting) => (
              <div key={setting} className="flex items-center gap-3">
                <div className="text-sm min-w-[120px]">{setting}</div>
                <AppLink
                  className="text-xs"
                  href="#"
                  onClick={(e) => {
                    e.preventDefault();
                    void doDetail(setting);
                  }}
                >
                  詳細
                </AppLink>
                <AppLink
                  className="text-xs"
                  href="#"
                  onClick={(e) => {
                    e.preventDefault();
                    void doChangeAux(setting);
                  }}
                >
                  補助設定変更
                </AppLink>
                <AppLink
                  className="text-xs text-[#e53e3e]"
                  href="#"
                  onClick={(e) => {
                    e.preventDefault();
                    void doDelete(setting);
                  }}
                >
                  削除
                </AppLink>
              </div>
            ))}
          </div>
        </div>
      </div>

      {auxDialog && (
        <AuxSettingDialog
          settingName={auxDialog.settingName}
          auxSetting={auxDialog.auxSetting}
          onSave={(aux) => void handleAuxSave(auxDialog.settingName, aux)}
          onCancel={() => setAuxDialog(null)}
        />
      )}
    </div>
  );
}
