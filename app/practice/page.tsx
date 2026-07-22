"use client";

import { useEffect, useState } from "react";
import { startAppEventService, stopAppEventService } from "@/lib/app-event/app-event-service";
import BigChar from "@/components/BigChar";
import Cashier from "@/components/cashier/Cashier";
import EditConfig from "@/components/EditConfig";
import Exam from "@/components/practice/exam/Exam";
import Hotline from "@/components/practice/exam/Hotline";
import { ExamStateProvider } from "@/components/practice/exam/exam-state";
import HoumonKango from "@/components/practice/houmon-kango/HoumonKango";
import RyouyouKeikakusho from "@/components/practice/ryouyou-keikakusho/RyouyouKeikakusho";
import RyouyouhiDouisho from "@/components/practice/ryouyouhi-douisho/RyouyouhiDouisho";
import Shujii from "@/components/practice/shujii/Shujii";
import OnshiServer from "@/components/practice/onshi-server/OnshiServer";
import DenshiShohou from "@/components/practice/denshi-shohou/DenshiShohou";
import PrintSetting from "@/components/practice/print-setting/PrintSetting";
import Scan from "@/components/practice/scan/Scan";
import Refer from "@/components/practice/refer/Refer";
import Shindansho from "@/components/practice/shindansho/Shindansho";
import Phone from "@/components/practice/phone/Phone";
import JihiKenshin from "@/components/practice/jihi-kenshin/JihiKenshin";
import RcptCheck from "@/components/practice/rcpt-check/RcptCheck";
import Rezept from "@/components/practice/rezept/Rezept";
import Henrei from "@/components/practice/henrei/Henrei";
import PrescExample from "@/components/practice/presc-example/PrescExample";
import ShohouUsage from "@/components/practice/shohou-usage/ShohouUsage";
import DXKasan from "@/components/practice/dx-kasan/DXKasan";
import DupPatient from "@/components/practice/dup-patient/DupPatient";
import { cn } from "@/lib/utils";

const menuItems = [
  "診察",
  "会計",
  "療養計画書",
  "訪問看護",
  "療養費同意書",
  "主治医意見書",
  "印刷設定",
  "スキャン",
  "紹介状",
  "診断書",
  "電話",
  "自費健診",
  "レセプトチェック",
  "レセプト",
  "返戻",
  "処方例管理",
  "処方用法管理",
  "オン資サーバー",
  "電子処方箋",
  "ＤＸ加算設定",
  "重複患者",
  "Config",
  "大きい文字",
];

export default function PracticePage() {
  const [selectedService, setSelectedService] = useState(menuItems[0]);

  useEffect(() => {
    startAppEventService();
    return () => stopAppEventService();
  }, []);

  return (
    <ExamStateProvider>
      <div className="flex flex-col gap-3 p-4">
        <div className="bg-[navy] text-white px-4 py-3 rounded-md text-[40px] select-none">
          診察
        </div>

        <div className="flex items-start flex-wrap gap-3">
          <div className="flex flex-col gap-3 min-w-50 max-w-50">
            <div className="bg-gray-100 p-3 rounded-md">
              <div className="flex flex-col items-stretch gap-0">
                {menuItems.map((item) => (
                  <a
                    key={item}
                    href="#"
                    onClick={(event) => {
                      event.preventDefault();
                      setSelectedService(item);
                    }}
                    className={cn(
                      "cursor-pointer outline-none hover:text-[#2b6cb0]",
                      selectedService === item ? "font-bold" : "font-normal",
                      "leading-tight"
                    )}
                  >
                    {item}
                  </a>
                ))}
              </div>
            </div>

            <div className="bg-gray-50 p-3 rounded-md border">
              <Hotline sendAs="practice" />
            </div>
          </div>

          <div className="flex-1 min-w-[280px] border rounded-md p-4 pt-0">
            <div className="flex flex-col gap-1">
              <div className="text-lg font-bold">
                {selectedService}
              </div>
              <div className={selectedService === "診察" ? "block" : "hidden"}>
                <Exam />
              </div>
              <div className={selectedService === "会計" ? "block" : "hidden"}>
                <Cashier />
              </div>
              {selectedService === "大きい文字" ? <BigChar /> : null}
              <div className={selectedService === "療養計画書" ? "block" : "hidden"}>
                <RyouyouKeikakusho isVisible={selectedService === "療養計画書"} />
              </div>
              <div className={selectedService === "訪問看護" ? "block" : "hidden"}>
                <HoumonKango isVisible={selectedService === "訪問看護"} />
              </div>
              <div className={selectedService === "療養費同意書" ? "block" : "hidden"}>
                <RyouyouhiDouisho isVisible={selectedService === "療養費同意書"} />
              </div>
              <div className={selectedService === "主治医意見書" ? "block" : "hidden"}>
                <Shujii isVisible={selectedService === "主治医意見書"} />
              </div>
              {selectedService === "印刷設定" ? <PrintSetting /> : null}
              {selectedService === "スキャン" ? <Scan /> : null}
              <div className={selectedService === "紹介状" ? "block" : "hidden"}>
                <Refer />
              </div>
              {selectedService === "診断書" ? <Shindansho /> : null}
              {selectedService === "電話" ? <Phone /> : null}
              {selectedService === "自費健診" ? <JihiKenshin /> : null}
              <div className={selectedService === "レセプトチェック" ? "block" : "hidden"}>
                <RcptCheck />
              </div>
              {selectedService === "レセプト" ? <Rezept /> : null}
              <div className={selectedService === "返戻" ? "block" : "hidden"}>
                <Henrei />
              </div>
              {selectedService === "処方例管理" ? <PrescExample /> : null}
              {selectedService === "処方用法管理" ? <ShohouUsage /> : null}
              <div className={selectedService === "オン資サーバー" ? "block" : "hidden"}>
                <OnshiServer />
              </div>
              <div className={selectedService === "電子処方箋" ? "block" : "hidden"}>
                <DenshiShohou />
              </div>
              {selectedService === "ＤＸ加算設定" ? <DXKasan /> : null}
              {selectedService === "重複患者" ? <DupPatient /> : null}
              {selectedService === "Config" ? <EditConfig /> : null}
            </div>
          </div>
        </div>
      </div>
    </ExamStateProvider>
  );
}
