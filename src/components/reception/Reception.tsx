"use client";

import { useEffect, useState } from "react";
import { startAppEventService, stopAppEventService } from "@/lib/app-event/app-event-service";
import { startOnshiFaceWatch } from "@/lib/onshi/onshi-face-watch";
import { onshiFaceXml, parseFaceXml } from "@/lib/onshi/onshi-face";
import {
  initialStateFromResult,
  resolveAll,
  type FaceConfirmState,
} from "@/lib/onshi/face-confirm-window";
import type { OnshiResult } from "@/lib/onshi-result/result";
import FaceConfirmedWindow from "@/components/cashier/face-confirmed-window/FaceConfirmedWindow";
import Cashier from "@/components/cashier/Cashier";
import Scan from "../scan/Scan";
import Hotline from "@/components/practice/exam/Hotline";
import AppLink from "@/components/ui-app/AppLink";
import { cn } from "@/lib/utils";

const menuItems = ["メイン", "スキャン"];

interface ReceptionProps {
  admin?: boolean;
}

export default function Reception({ admin = false }: ReceptionProps) {
  const [selectedService, setSelectedService] = useState(menuItems[0]);
  const [faceConfirm, setFaceConfirm] = useState<{
    result: OnshiResult;
    state: FaceConfirmState;
  } | null>(null);

  useEffect(() => {
    startAppEventService();
    let stopOnshiWatch: (() => void) | null = null;
    startOnshiFaceWatch((fileName) => {
      void handleFaceFile(fileName);
    })
      .then((stop) => {
        stopOnshiWatch = stop;
      })
      .catch((e) => console.error("onshi face watch failed", e));
    return () => {
      stopAppEventService();
      stopOnshiWatch?.();
    };
  }, []);

  async function handleFaceFile(fileName: string) {
    try {
      const xml = await onshiFaceXml(fileName);
      const result = parseFaceXml(xml);
      const base = initialStateFromResult(result);
      const state =
        base.kind === "initial"
          ? await resolveAll(result.resultList[0])
          : base;
      setFaceConfirm({ result, state });
    } catch (e) {
      console.error("handle onshi face file failed", e);
      alert(
        "顔認証データの処理に失敗しました: " +
          (e instanceof Error ? e.message : String(e)),
      );
    }
  }

  return (
    <div className="p-5">
      <div className="mx-[10%]">
        <div className="bg-[#17a2b8] text-white p-4 text-[40px] select-none">
          受付
        </div>

        <div className="flex items-start mt-1.5">
          <div className="flex-[0_0_200px] mr-1.5 mb-2.5">
            <div className="bg-[#eee] p-1.5 mb-2.5">
              {menuItems.map((item, i) => (
                <AppLink
                  key={item}
                  href="#"
                  className={cn(
                    "block",
                    i < menuItems.length - 1 ? "mb-1" : "",
                    selectedService === item ? "font-bold" : "font-normal"
                  )}
                  onClick={(event) => {
                    event.preventDefault();
                    setSelectedService(item);
                  }}
                >
                  {item}
                </AppLink>
              ))}
            </div>
            <div className="mb-2.5">
              <Hotline sendAs="reception" admin={admin} />
            </div>
          </div>

          <div className="flex-[1_1_auto] ml-1.5 mb-2.5">
            {selectedService === "メイン" && <Cashier admin={admin} />}
            {selectedService === "スキャン" && <Scan />}
          </div>
        </div>
      </div>
      {faceConfirm && (
        <FaceConfirmedWindow
          isOpen={true}
          result={faceConfirm.result}
          initialState={faceConfirm.state}
          admin={admin}
          onClose={() => setFaceConfirm(null)}
        />
      )}
    </div>
  );
}
