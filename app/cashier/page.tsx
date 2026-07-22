"use client";

import { useEffect } from "react";
import { startAppEventService, stopAppEventService } from "@/lib/app-event/app-event-service";
import Cashier from "@/components/cashier/Cashier";

export default function CashierPage() {
  useEffect(() => {
    startAppEventService();
    return () => stopAppEventService();
  }, []);

  return <Cashier />;
}
