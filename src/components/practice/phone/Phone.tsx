"use client";

import { useEffect, useRef, useState } from "react";
import { connect, disconnect } from "@/lib/twilio";
import AppButton from "@/components/ui-app/AppButton";
import AppInput from "@/components/ui-app/AppInput";

function formatPhoneNumber(raw: string): string {
  let n = raw.trim();
  n = n.replaceAll(/[-() ]/g, "");
  if (/^\d{8}$/.test(n)) {
    n = `03${n}`;
  }
  if (n.startsWith("0")) {
    n = n.substring(1);
  }
  if (!n.startsWith("+")) {
    n = `+81${n}`;
  }
  return n;
}

export default function Phone() {
  const [phoneNumber, setPhoneNumber] = useState("");
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    inputRef.current?.focus();
  }, []);

  function doCall() {
    const n = formatPhoneNumber(phoneNumber);
    if (n) {
      connect(n);
    } else {
      alert("電話番号が不正です。");
    }
  }

  function doHangup() {
    disconnect();
  }

  return (
    <div>
      <div className="flex flex-col gap-3">
        <div className="flex items-center gap-2">
          <AppInput
            ref={inputRef}
            size="sm"
            value={phoneNumber}
            onChange={(e) => setPhoneNumber(e.target.value)}
            placeholder="電話番号"
            className="max-w-[16em]"
            onKeyDown={(e) => {
              if (e.key === "Enter") doCall();
            }}
          />
          <AppButton size="sm" onClick={doCall}>
            発信
          </AppButton>
          <AppButton size="sm" variant="outline" onClick={doHangup}>
            終了
          </AppButton>
        </div>
      </div>
    </div>
  );
}
