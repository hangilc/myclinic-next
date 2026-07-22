"use client";

import { useState } from "react";
import { Menu } from "lucide-react";
import { getClinicInfo, searchPatient } from "@/lib/api";
import type { Patient } from "@/lib/models/patient";
import SearchPatientResultDialog from "./SearchPatientResultDialog";
import NewPatientDialog from "./NewPatientDialog";
import MishuuDialog from "./MishuuDialog";
import FaceListDialog from "./face-confirmed-window/FaceListDialog";
import FaceXmlInputDialog from "./face-confirmed-window/FaceXmlInputDialog";
import FaceConfirmedWindow from "./face-confirmed-window/FaceConfirmedWindow";
import { onshiFaceList, onshiFaceXml, type OnshiFaceConfirmed } from "@/lib/onshi/onshi-face";
import { createMockOnshiResult } from "@/lib/onshi/onshi-mock";
import type { OnshiResult } from "@/lib/onshi-result/result";
import type { FaceConfirmState } from "@/lib/onshi/face-confirm-window";
import type { Op } from "@/lib/drawer/compiler/op";
import { drawReceipt } from "@/lib/drawer/forms/receipt/receipt-drawer";
import { ReceiptDrawerData } from "@/lib/drawer/forms/receipt/receipt-drawer-data";
import DrawerDialog from "@/lib/drawer/DrawerDialog";
import AppButton from "@/components/ui-app/AppButton";
import AppInput from "@/components/ui-app/AppInput";
import { AppMenu, type AppMenuItem } from "@/components/ui-app/AppMenu";

const isDev = process.env.NODE_ENV === "development";

interface TopBlockProps {
  onSelectPatient: (patient: Patient) => void;
  admin?: boolean;
}

export default function TopBlock({ onSelectPatient, admin = false }: TopBlockProps) {
  const [searchText, setSearchText] = useState("");
  const [searchResults, setSearchResults] = useState<Patient[] | null>(null);
  const [showNewPatient, setShowNewPatient] = useState(false);
  const [showMishuu, setShowMishuu] = useState(false);
  const [faceList, setFaceList] = useState<OnshiFaceConfirmed[] | null>(null);
  const [faceXml, setFaceXml] = useState<string | null>(null);
  const [faceConfirm, setFaceConfirm] = useState<{
    result: OnshiResult;
    state: FaceConfirmState;
  } | null>(null);
  const [receiptOps, setReceiptOps] = useState<Op[] | null>(null);

  async function doListFaceConfirm() {
    const list = await onshiFaceList();
    setFaceList(list);
  }

  async function doSelectFace(item: OnshiFaceConfirmed) {
    const xml = await onshiFaceXml(item.fileName);
    setFaceList(null);
    setFaceXml(xml);
  }

  async function doBlankReceipt() {
    const receipt = new ReceiptDrawerData();
    const clinicInfo = await getClinicInfo();
    receipt.clinicName = clinicInfo.name;
    receipt.addressLines = [
      clinicInfo.postalCode,
      clinicInfo.address,
      clinicInfo.tel,
      clinicInfo.fax,
      clinicInfo.homepage,
    ];
    setReceiptOps(drawReceipt(receipt));
  }

  async function doSearch() {
    const text = searchText.trim();
    if (!text) return;
    const result = await searchPatient(text);
    if (result.length === 1) {
      onSelectPatient(result[0]);
    } else {
      setSearchResults(result);
    }
    setSearchText("");
  }

  const menuItems: AppMenuItem[] = [
    { label: "未収処理", onClick: () => setShowMishuu(true) },
    { label: "手書き領収書印刷", onClick: () => void doBlankReceipt() },
  ];

  return (
    <>
      <div className="flex items-center gap-3">
        <div className="text-xl font-bold mr-4 shrink-0 whitespace-nowrap">受付患者</div>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            void doSearch();
          }}
        >
          <div className="flex items-center gap-2">
            <AppInput
              size="sm"
              className="w-[10em]"
              value={searchText}
              onChange={(e) => setSearchText(e.target.value)}
              placeholder="患者検索"
            />
            <AppButton type="submit" size="sm">検索</AppButton>
          </div>
        </form>
        <AppButton size="sm" onClick={() => setShowNewPatient(true)}>新規患者</AppButton>
        <AppButton size="sm" onClick={() => void doListFaceConfirm()}>顔認証一覧</AppButton>
        {isDev && (
          <AppButton
            size="sm"
            variant="outline"
            onClick={() =>
              setFaceXml(
                createMockOnshiResult({
                  name: "模擬　次郎",
                  nameKana: "ﾓｷﾞ ｼﾞﾛｳ",
                  birthdate: "1957-06-02",
                }),
              )
            }
          >
            オン資テスト
          </AppButton>
        )}
        <AppMenu
          side="bottom"
          align="end"
          items={menuItems}
          trigger={
            <button
              type="button"
              aria-label="メニュー"
              className="cursor-pointer text-gray-600 p-1 bg-transparent border-none outline-none"
            >
              <Menu size={20} />
            </button>
          }
        />
      </div>
      {searchResults !== null && (
        <SearchPatientResultDialog
          isOpen={true}
          results={searchResults}
          onSelect={(patient) => {
            setSearchResults(null);
            onSelectPatient(patient);
          }}
          onClose={() => setSearchResults(null)}
        />
      )}
      {showNewPatient && (
        <NewPatientDialog
          isOpen={true}
          onClose={() => setShowNewPatient(false)}
          onCreated={(patient) => {
            setShowNewPatient(false);
            onSelectPatient(patient);
          }}
        />
      )}
      {showMishuu && (
        <MishuuDialog
          isOpen={true}
          onClose={() => setShowMishuu(false)}
        />
      )}
      {faceList !== null && (
        <FaceListDialog
          isOpen={true}
          list={faceList}
          onClose={() => setFaceList(null)}
          onSelect={(item) => void doSelectFace(item)}
        />
      )}
      {faceXml !== null && (
        <FaceXmlInputDialog
          isOpen={true}
          initialXml={faceXml}
          onClose={() => setFaceXml(null)}
          onParsed={(result, state) => {
            setFaceXml(null);
            setFaceConfirm({ result, state });
          }}
        />
      )}
      {faceConfirm !== null && (
        <FaceConfirmedWindow
          isOpen={true}
          result={faceConfirm.result}
          initialState={faceConfirm.state}
          admin={admin}
          onClose={() => setFaceConfirm(null)}
        />
      )}
      {receiptOps !== null && (
        <DrawerDialog
          isOpen={true}
          ops={receiptOps}
          width={148}
          height={105}
          scale={3}
          title="領収書印刷"
          kind="receipt"
          onClose={() => setReceiptOps(null)}
        />
      )}
    </>
  );
}
