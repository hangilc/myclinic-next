"use client";

import { useEffect, useRef, useState } from "react";
import { dictGet, dictSet } from "@/lib/api";
import AppButton from "@/components/ui-app/AppButton";
import AppInput from "@/components/ui-app/AppInput";

export default function OnshiServerEdit() {
  const [url, setUrl] = useState("");
  const [saved, setSaved] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    void dictGet("onshi-server").then((value) => {
      setUrl(value);
      setTimeout(() => inputRef.current?.focus(), 100);
    });
  }, []);

  async function handleSave() {
    await dictSet("onshi-server", url.trim());
    setSaved(true);
    setTimeout(() => setSaved(false), 2000);
  }

  return (
    <div>
      <div className="text-sm mb-1">サーバーURL</div>
      <div className="flex items-center gap-2">
        <AppInput
          ref={inputRef}
          size="sm"
          className="w-[20em]"
          value={url}
          onChange={(e) => setUrl(e.target.value)}
          placeholder="http://localhost:8000"
        />
        <AppButton size="sm" onClick={handleSave}>設定</AppButton>
      </div>
      {saved && <div className="text-sm text-[green] mt-1">保存しました</div>}
    </div>
  );
}
