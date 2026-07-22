"use client";

import { useState } from "react";
import AppInput from "@/components/ui-app/AppInput";

export default function BigChar() {
  const [chr, setChr] = useState("");

  return (
    <div className="flex flex-col gap-4">
      <AppInput
        value={chr}
        onChange={(event) => setChr(event.target.value)}
        className="text-[20px] max-w-[200px]"
        autoFocus
      />
      <div className="text-[300px] font-serif leading-none">
        {chr}
      </div>
    </div>
  );
}
