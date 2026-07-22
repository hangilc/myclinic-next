"use client";

import { useState } from "react";
import { getConfig, setConfig } from "@/lib/api";
import { dxKasanAppliedSchema } from "@/lib/models/dx-kasan";
import { z } from "zod";
import AppButton from "@/components/ui-app/AppButton";
import AppTextarea from "@/components/ui-app/AppTextarea";

const dxKasanSeriesSchema = z.array(dxKasanAppliedSchema);

export default function DXKasan() {
  const [editValue, setEditValue] = useState("");

  async function doSend() {
    const text = editValue.trim();
    if (!text) {
      alert("値が入力されていません。");
      return;
    }
    let parsed: unknown;
    try {
      parsed = JSON.parse(text);
    } catch {
      alert("JSONの解析に失敗しました。");
      return;
    }
    const result = dxKasanSeriesSchema.safeParse(parsed);
    if (!result.success) {
      alert("バリデーションエラー：" + result.error.message);
      return;
    }
    await setConfig("dx-kasan", result.data);
    alert("設定を保存しました。");
  }

  async function doRefresh() {
    const value = await getConfig("dx-kasan");
    setEditValue(JSON.stringify(value, null, 2));
  }

  return (
    <div>
      <div className="flex flex-col gap-3">
        <div className="text-sm">DX加算設定（JSON形式）</div>
        <AppTextarea
          size="sm"
          className="w-[30em] h-[30em] font-mono"
          value={editValue}
          onChange={(e) => setEditValue(e.target.value)}
        />
        <div className="flex items-center gap-2">
          <AppButton size="sm" onClick={() => void doSend()}>
            保存
          </AppButton>
          <AppButton size="sm" variant="outline" onClick={() => void doRefresh()}>
            更新
          </AppButton>
        </div>
      </div>
    </div>
  );
}
