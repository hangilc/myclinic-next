"use client";

import { useState } from "react";
import { hasHikitsugi, extractHikitsugi } from "./hikitsugi";
import { deleteText, enterText, getVisit, getPatient, getHokenInfoForVisit, getClinicInfo, postHotline, getConfig } from "@/lib/api";
import { useExamState, useExamDispatch, getTargetVisitId } from "../../exam-state";

import { convTextToPresc } from "@/lib/denshi-shohou/from-text/conv-text-to-presc";
import type { PrescInfoData } from "@/lib/denshi-shohou/presc-info";
import type { Text as ModelText } from "@/lib/models/text";
import { DateWrapper } from "@/lib/date-wrapper";
import { extractCreatinineFromKensa, type Sex } from "./egfr";
import { extractBwFromText, extractHtFromText } from "./bmi";
import DenshiEditorDialog from "@/components/denshi-shohou-editor/DenshiEditorDialog";
import { init as denshiEditorInit, setTitle as denshiEditorSetTitle } from "@/components/denshi-shohou-editor/denshi-editor-store";
import { validatePrescInfoForSaving } from "@/lib/denshi-shohou/validate-denshi-shohou";
import { parseShohou } from "@/lib/denshi-shohou/parse-shohou3";
import { initPrescInfoData } from "@/lib/denshi-shohou/visit-shohou";
import { denshiToPrint } from "@/lib/denshi-shohou/denshi-to-print";
import { drawShohousen2025 } from "@/lib/drawer/forms/shohousen-2025/drawShohousen2025";
import { checkForSenpatsu } from "@/lib/denshi-shohou/parse-shohou";
import type { Op } from "@/lib/drawer/compiler/op";
import DrawerDialog from "@/lib/drawer/DrawerDialog";
import { AppMenu } from "@/components/ui-app/AppMenu";
import AppButton from "@/components/ui-app/AppButton";
import AppLink, { appLinkVariants } from "@/components/ui-app/AppLink";
import AppTextarea from "@/components/ui-app/AppTextarea";

export interface MailState {
  to: string;
  from: string;
  content: string;
  subject: string;
}

export interface EgfrState {
  cr: string;
  age: string;
  sex: Sex;
}

export interface BmiState {
  ht: string;
  bw: string;
  content: string;
}

interface RegularTextFormProps {
  initText?: string;
  textId: number;
  visitId: number;
  onEnter: (content: string) => void;
  onCancel: () => void;
  onMail?: (state: MailState) => void;
  onEgfr?: (state: EgfrState) => void;
  onBmi?: (state: BmiState) => void;
}

export default function RegularTextForm({
  initText = "",
  textId,
  visitId,
  onEnter,
  onCancel,
  onMail,
  onEgfr,
  onBmi,
}: RegularTextFormProps) {
  const [content, setContent] = useState(initText);
  const [showDenshiEditor, setShowDenshiEditor] = useState(false);
  const [printState, setPrintState] = useState<{
    pages: Op[][];
    hasSenpatsu: boolean;
  } | null>(null);
  const examState = useExamState();
  const dispatch = useExamDispatch();
  const currentVisitId = examState.currentVisitId;
  const currentPatientId = examState.currentPatient?.patientId;
  const hasCopyTarget =
    (currentVisitId !== 0 &&
      currentVisitId !== visitId) ||
    (examState.tempVisitId !== 0 && examState.tempVisitId !== visitId);
  const showHikitsugi = hasHikitsugi(initText) && hasCopyTarget;
  const isRawPresc = content.startsWith("院外処方\nＲｐ）\n");
  const isKensaText = textId !== 0 &&
    /^\d+\s+\d+\/\d+\/\d+.+\r?\n検査結果：/.test(initText);
  const bmiHt = extractHtFromText(content);
  const bmiBw = extractBwFromText(content);
  const isBmiText = bmiHt !== null && bmiBw !== null;

  async function handleHikitsugiCopy() {
    const targetVisitId = getTargetVisitId(examState);
    if (targetVisitId !== 0) {
      const s = extractHikitsugi(content);
      await enterText({ textId: 0, visitId: targetVisitId, content: s });
      await dispatch({ type: "reload-visit", visitId: targetVisitId });
      onCancel();
    } else {
      alert("コピー先を見つけられませんでした。");
    }
  }

  async function handlePrint() {
    const shohou = parseShohou(content);
    if (typeof shohou === "string") {
      alert("処方の解析に失敗しました：" + shohou);
      return;
    }
    try {
      const prescData = await initPrescInfoDataFromVisit();
      const data = denshiToPrint(prescData);
      data.shohou = shohou;
      data.isDenshi = false;
      data.accessCode = undefined;
      const hasSenpatsu = checkForSenpatsu(shohou);
      const pages = drawShohousen2025(data);
      setPrintState({ pages, hasSenpatsu });
    } catch (ex) {
      const message = ex instanceof Error ? ex.message : String(ex);
      alert("印刷データの作成に失敗しました：" + message);
    }
  }

  async function initPrescInfoDataFromVisit() {
    const visit = await getVisit(visitId);
    const patient = await getPatient(visit.patientId);
    const hokenInfo = await getHokenInfoForVisit(visitId);
    const clinicInfo = await getClinicInfo();
    return initPrescInfoData(visit, patient, hokenInfo, clinicInfo);
  }

  async function handleDelete() {
    if (confirm("この文章を削除していいですか？")) {
      await deleteText(textId);
      void dispatch({ type: "reload-visit", visitId });
      onCancel();
    }
  }

  async function handleConvToDenshi() {
    if( !isRawPresc ){
      console.error("cannot happen");
      return;
    }
    try {
      const data = await convTextToPresc(content, visitId);
      await denshiEditorInit(data);
      denshiEditorSetTitle("電子処方に変換");
      setShowDenshiEditor(true);
    } catch (ex) {
      const message = ex instanceof Error ? ex.message : String(ex);
      alert(message);
    }
  }

  async function doMail() {
    if (currentPatientId == null) return;
    const patient = await getPatient(currentPatientId);
    const memo = patient.memo as Record<string, string> | undefined;
    const addr = memo?.email;
    if (!addr) {
      alert("患者のメールアドレスが登録されていません。");
      return;
    }
    const fromConfig = await getConfig("doctor-email");
    const from = typeof fromConfig === "string" ? fromConfig : "";
    if (!from) {
      alert("医師のメールアドレスが登録されていません。");
      return;
    }
    let mailContent = `${patient.lastName}様、\n\n血液検査の結果です。\n\n${initText}`;
    mailContent = mailContent.replaceAll(/^(?!\s*$)\s+/gm, "");
    if (onMail) {
      onMail({ to: addr, from, content: mailContent, subject: "検査結果" });
    }
  }

  async function handleDenshiEnter(presc: PrescInfoData) {
    const memo = JSON.stringify({
      kind: "shohou",
      shohou: presc,
      prescriptionId: undefined,
    });
    const newText: ModelText = {
      textId: 0,
      visitId,
      content: "",
      memo,
    };
    await enterText(newText);
    await dispatch({ type: "reload-visit", visitId });
    setShowDenshiEditor(false);
    onCancel();
  }

  return (
    <>
      <AppTextarea
        autoFocus
        value={content}
        onChange={(e) => setContent(e.target.value)}
        rows={10}
        className="leading-tight"
      />
      <div className="flex items-center gap-2 mt-1">
        {isRawPresc && (
          <AppMenu
            side="bottom"
            align="start"
            items={[
              { label: "印刷", onClick: handlePrint },
              { label: "電子処方に", onClick: handleConvToDenshi },
            ]}
            trigger={
              <button type="button" className={appLinkVariants()}>
                処方
              </button>
            }
          />
        )}
        <AppButton onClick={() => onEnter(content)} size="sm" variant="primary">
          入力
        </AppButton>
        <AppButton onClick={onCancel} size="sm">
          キャンセル
        </AppButton>
        {isBmiText && onBmi && (
          <AppLink
            onClick={() =>
              onBmi({
                ht: bmiHt?.toString() ?? "",
                bw: bmiBw?.toString() ?? "",
                content,
              })
            }
          >
            BMI計算
          </AppLink>
        )}
        {showHikitsugi && <AppLink onClick={handleHikitsugiCopy}>引継コピー</AppLink>}
        {isKensaText && <AppLink onClick={() => void doMail()}>メール送信</AppLink>}
        {isKensaText && (
          <AppLink
            onClick={() => {
              if (!examState.currentPatient || !onEgfr) return;
              onEgfr({
                cr: extractCreatinineFromKensa(initText)?.toString() ?? "",
                age: DateWrapper.from(new Date(examState.currentPatient.birthday))
                  .getAge()
                  .toString(),
                sex: (examState.currentPatient.sex === "F" ? "F" : "M") as Sex,
              });
            }}
          >
            eGFR
          </AppLink>
        )}
        <AppLink onClick={handleDelete}>削除</AppLink>
      </div>
      {showDenshiEditor && currentPatientId != null && (
        <DenshiEditorDialog
          patientId={currentPatientId}
          // validate={validatePrescInfoForSaving}
          onEnter={handleDenshiEnter}
          onCancel={() => setShowDenshiEditor(false)}
        />
      )}
      <DrawerDialog
        isOpen={printState !== null}
        pages={printState?.pages}
        width={148}
        height={210}
        scale={3}
        kind="shohousen2024"
        title="処方箋印刷"
        onClose={() => {
          setPrintState(null);
          onCancel();
        }}
        onPrint={() => {
          if (printState?.hasSenpatsu) {
            postHotline({
              message:
                "[Bot] 処方箋印刷：「変更不可」または「患者希望」にチェックが入っています。押印を２か所にしてください。",
              sender: "practice",
              recipient: "reception",
            }).catch((err) => {
              console.error("Failed to send hotline message:", err);
            });
          }
        }}
      />
    </>
  );
}
