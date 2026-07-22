"use client";

import { useState } from "react";
import type { VisitEx } from "@/lib/models/visit-ex";
import { Charge } from "@/lib/models/charge";
import PaymentEditForm from "./payment/PaymentEditForm";
import PaymentStatus from "./payment/PaymentStatus";

interface RecordPaymentProps {
  visit: VisitEx;
}

export function formatPayment(charge: Charge | undefined | null): string {
  if (charge == null) {
    return "（未請求）";
  } else {
    return `請求額：${charge.charge.toLocaleString()}円`;
  }
}

export default function RecordPayment({ visit } : RecordPaymentProps) {
  const [mode, setMode] = useState<"disp" | "edit">("disp");

  if (mode === "edit") {
    return <PaymentEditForm visit={visit} onClose={() => setMode("disp")} />;
  }

  return (
    <div
      className={visit.chargeOption ? "cursor-pointer" : undefined}
      onClick={visit.chargeOption ? () => setMode("edit") : undefined}
    >
      {formatPayment(visit.chargeOption)}
      <PaymentStatus visit={visit} />
    </div>
  );
}
