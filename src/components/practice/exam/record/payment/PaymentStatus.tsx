"use client";

import type { VisitEx } from "@/lib/models/visit-ex";

interface PaymentStatusResult {
  rep: string;
  color: string | undefined;
}

function resolvePaymentStatus(visit: VisitEx): PaymentStatusResult {
  const charge = visit.chargeOption;
  const pay = visit.lastPayment;
  if (charge == null) {
    return { rep: "", color: undefined };
  } else {
    if (pay == null || (charge.charge > 0 && pay.amount === 0)) {
      return { rep: "（未収）", color: "red" };
    } else if (charge.charge > pay.amount) {
      return { rep: "領収額不足", color: "orange" };
    } else if (charge.charge < pay.amount) {
      return { rep: "領収額超過", color: "blue" };
    } else {
      return { rep: "", color: undefined };
    }
  }
}

interface PaymentStatusProps {
  visit: VisitEx;
}

export default function PaymentStatus({ visit }: PaymentStatusProps) {
  const status = resolvePaymentStatus(visit);
  if (!status.rep) return null;
  return <span style={{ color: status.color }}>{status.rep}</span>;
}
