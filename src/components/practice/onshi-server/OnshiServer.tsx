"use client";

import { useState } from "react";
import OnshiServerEdit from "./OnshiServerEdit";
import OnshiConfirm from "./OnshiConfirm";
import AppButton from "@/components/ui-app/AppButton";

type Workarea = null | "edit" | "confirm";

export default function OnshiServer() {
  const [workarea, setWorkarea] = useState<Workarea>(null);

  return (
    <div>
      <div className="flex items-center gap-2 mb-3">
        <AppButton size="sm" variant="outline" className="border-gray-400" onClick={() => setWorkarea(v => v === "edit" ? null : "edit")}>サーバー設定</AppButton>
        <AppButton size="sm" variant="outline" className="border-gray-400" onClick={() => setWorkarea(v => v === "confirm" ? null : "confirm")}>資格確認</AppButton>
      </div>
      {workarea === "edit" && <OnshiServerEdit />}
      {workarea === "confirm" && <OnshiConfirm />}
    </div>
  );
}
