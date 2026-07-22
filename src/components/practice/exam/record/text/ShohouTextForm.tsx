"use client";

import { toaster } from "@/lib/toaster";
import { useState } from "react";
import { TextWrapper, type ShohouTextMemo } from "@/lib/wrappers/text-wrapper";

import type {
  PrescInfoData,
  RP剤情報,
  薬品情報,
} from "@/lib/denshi-shohou/presc-info";
import { toZenkaku } from "@/lib/zenkaku";
import {
  amountDisp,
  daysTimesDisp,
  futanKubunDisp,
  unevenDisp,
  usageDisp,
} from "@/lib/denshi-shohou/disp/disp-util";
import { DateWrapper } from "@/lib/date-wrapper";
import {
  decodeBase64ToFile,
  deleteText,
  enterText,
  getClinicInfo,
  getText,
  postHotline,
  updateText,
} from "@/lib/api";
import { eq公費レコード } from "@/lib/denshi-shohou/presc-info";
import { clear保険区分レコード } from "@/lib/denshi-shohou/presc-info-helper";
import { initPrescInfoDataFromVisitId } from "@/lib/denshi-shohou/visit-shohou";
import { createPrescInfo } from "@/lib/denshi-shohou/presc-info";
import { denshiToOldShohou } from "@/lib/denshi-shohou/denshi-to-old-shohou";
import {
  portalTmpFileUrl,
  prescStatus,
  registerPresc,
  shohouHikae,
  shohouHikaeFilename,
  unregisterPresc,
} from "@/lib/denshi-shohou/presc-api";
import {
  checkShohouResult,
  type HikaeResult,
  type RegisterResult,
  type StatusResult,
} from "@/lib/denshi-shohou/shohou-interface";
import {
  useExamState,
  useExamDispatch,
  getTargetVisitId,
} from "@/components/practice/exam/exam-state";
import { denshiToPrint } from "@/lib/denshi-shohou/denshi-to-print";
import { checkForSenpatsu } from "@/lib/denshi-shohou/parse-shohou";
import { drawShohousen2025 } from "@/lib/drawer/forms/shohousen-2025/drawShohousen2025";
import type { Op } from "@/lib/drawer/compiler/op";
import DrawerDialog from "@/lib/drawer/DrawerDialog";
import DenshiEditorDialog from "@/components/denshi-shohou-editor/DenshiEditorDialog";
import {
  init as denshiEditorInit,
  setTitle as denshiEditorSetTitle,
} from "@/components/denshi-shohou-editor/denshi-editor-store";
import {
  validatePrescInfoForSaving,
  validatePrescInfoForRegistering,
} from "@/lib/denshi-shohou/validate-denshi-shohou";
import { Text as ModelText } from "@/lib/models/text";
import { ClinicInfoWrapper } from "@/lib/wrappers/clinic-info-wrapper";
import { ClinicInfo } from "@/lib/models/clinic-info";
import AppDialog from "@/components/ui-app/AppDialog";
import AppButton from "@/components/ui-app/AppButton";
import AppLink from "@/components/ui-app/AppLink";

function DrugDisp({ drug }: { drug: 薬品情報 }) {
  const name = drug.薬品レコード.薬品名称;
  const amount = amountDisp(drug.薬品レコード);
  return (
    <div>
      <div>
        <span>{name || "（未設定）"}</span>{" "}
        <span className="whitespace-nowrap">{amount}</span>
        {drug.不均等レコード && <>（{unevenDisp(drug.不均等レコード)}）</>}
      </div>
      {drug.負担区分レコード && (
        <div>{futanKubunDisp(drug.負担区分レコード)}</div>
      )}
      {drug.薬品補足レコード?.map((sup, i) => (
        <div key={i}>{sup.薬品補足情報}</div>
      ))}
    </div>
  );
}

function GroupsDisp({ groups }: { groups: RP剤情報[] }) {
  return (
    <div className="grid grid-cols-[auto_1fr] gap-1">
      {groups.map((group, i) => (
        <div key={i} className="contents">
          <div>{toZenkaku((i + 1).toString())}）</div>
          <div>
            <div>
              {group.薬品情報グループ.map((drug, j) => (
                <div key={j}>
                  <DrugDisp drug={drug} />
                </div>
              ))}
            </div>
            <div>
              {usageDisp(group)}{" "}
              <span className="whitespace-nowrap">{daysTimesDisp(group)}</span>
            </div>
          </div>
        </div>
      ))}
    </div>
  );
}

interface ShohouTextFormProps {
  textId: number;
  visitId: number;
  memo: ShohouTextMemo;
  onClose: () => void;
}

export default function ShohouTextForm({
  memo,
  textId,
  visitId,
  onClose,
}: ShohouTextFormProps) {
  const shohou = memo.shohou;
  const prescriptionId = memo.prescriptionId;
  const prolog = `院外処方（電子${prescriptionId ? "登録" : ""}）`;
  const examState = useExamState();
  const dispatch = useExamDispatch();
  const currentPatientId = examState.currentPatient?.patientId;
  const [printState, setPrintState] = useState<{
    pages: Op[][];
    hasSenpatsu: boolean;
  } | null>(null);
  const [showEditor, setShowEditor] = useState(false);
  const [showCode, setShowCode] = useState(false);
  const [showStatus, setShowStatus] = useState(false);
  const [statusResult, setStatusResult] = useState<StatusResult | null>(null);
  const [registerErrorMessage, setRegisterErrorMessage] = useState<string | null>(null);
  const { currentVisitId } = useExamState();

  async function handleDelete() {
    if (confirm("この処方を削除していいですか？")) {
      await deleteText(textId);
      await dispatch({ type: "reload-visit", visitId });
      onClose();
    }
  }

  function handlePrint() {
    const visit = examState.visits.find((v) => v.visitId === visitId);
    if (visit) {
      const visitDate = DateWrapper.from(visit.visitedAt).asSqlDate();
      const today = DateWrapper.today().asSqlDate();
      if (visitDate !== today) {
        if (!confirm("本日の処方ではありませんが、印刷を実行しますか？")) {
          return;
        }
      }
    }
    const data = denshiToPrint(shohou);
    const hasSenpatsu = checkForSenpatsu(data.shohou);
    const pages = drawShohousen2025(data);
    setPrintState({ pages, hasSenpatsu });
  }

  async function handleEdit() {
    const visit = examState.visits.find((v) => v.visitId === visitId);
    if (visit) {
      const visitDate = DateWrapper.from(visit.visitedAt).asSqlDate();
      const today = DateWrapper.today().asSqlDate();
      if (visitDate !== today) {
        if (!confirm("本日の処方ではありませんが、編集を実行しますか？")) {
          return;
        }
      }
    }
    await denshiEditorInit(memo.shohou);
    denshiEditorSetTitle("処方の編集");
    setShowEditor(true);
  }

  async function handleCopy() {
    const targetVisitId = getTargetVisitId(examState);
    if (targetVisitId === 0) {
      alert("コピー先を見つけられませんでした。");
      return;
    }
    const srcData = shohou;
    const dstData = await initPrescInfoDataFromVisitId(targetVisitId);
    Object.assign(dstData, {
      引換番号: undefined,
      RP剤情報グループ: srcData.RP剤情報グループ,
      提供情報レコード: srcData.提供情報レコード,
      備考レコード: srcData.備考レコード,
    });
    // check kouhi compatibility
    function kouhiCompat(
      a: PrescInfoData["第一公費レコード"],
      b: PrescInfoData["第一公費レコード"],
    ): boolean {
      if (a && b) return eq公費レコード(a, b);
      return a === b;
    }
    if (
      !kouhiCompat(srcData.第一公費レコード, dstData.第一公費レコード) ||
      !kouhiCompat(srcData.第二公費レコード, dstData.第二公費レコード) ||
      !kouhiCompat(srcData.第三公費レコード, dstData.第三公費レコード) ||
      !kouhiCompat(srcData.特殊公費レコード, dstData.特殊公費レコード)
    ) {
      alert(
        "警告：公費レコードが一致しません。\nコピー先の保険区分レコードを削除します。",
      );
      clear保険区分レコード(dstData.RP剤情報グループ);
    }
    const wrap = new TextWrapper({
      textId: 0,
      visitId: targetVisitId,
      content: "",
    });
    wrap.setMemo({
      kind: "shohou",
      shohou: dstData,
      prescriptionId: undefined,
    });
    const newText = wrap.getModel();
    const entered = await enterText(newText);
    await dispatch({ type: "append-text", text: entered });
    await dispatch({ type: "add-to-new-presc", textId: entered.textId })
    onClose();
  }

  async function handleOldShohou() {
    const content = denshiToOldShohou(shohou);
    await enterText({ textId: 0, visitId, content });
    await dispatch({ type: "reload-visit", visitId });
    onClose();
  }

  async function handleCopyText() {
    const content = denshiToOldShohou(shohou);
    await navigator.clipboard.writeText(content);
    toaster.create({
      title: "クリップボードにコピーしました",
      type: "success",
      duration: 3000,
    });
    onClose();
  }

  async function handleRegister() {
    if (shohou.引換番号) {
      alert("既に登録されています。");
      return;
    }
    if (!confirm("電子処方箋を発行しますか？")) {
      return;
    }
    try {
      await validatePrescInfoForRegistering(shohou);
    } catch (ex) {
      const message = ex instanceof Error ? ex.message : String(ex);
      setRegisterErrorMessage(message);
      return;
    }
    await doRegister();
  }

  async function doRegister() {
    const prescInfo = createPrescInfo(shohou);
    const csvData = btoa(
      new TextEncoder()
        .encode(prescInfo)
        .reduce((s, b) => s + String.fromCharCode(b), ""),
    );
    const tokenUrl =
      "https://hpkicardless-clientadapter-server:3000/token?secondarycert-id=main";
    let res = await fetch(tokenUrl);
    if (!res.ok) {
      const authUrl =
        "https://hpkicardless-clientadapter-server:3000/auth/login?secondarycert-id=main";
      window.open(authUrl, "_blank");
      return;
    }
    const tokenBody = await res.json();
    if (!tokenBody.result) {
      const authUrl =
        "https://hpkicardless-clientadapter-server:3000/auth/login?secondarycert-id=main";
      window.open(authUrl, "_blank");
      return;
    }
    const token = tokenBody.source;
    res = await fetch(
      "https://hpkicardless-clientadapter-server:5000/signature/prescription/sign",
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ token, csvData }),
      },
    );
    if (!res.ok) {
      alert("failed to sign");
      return;
    }
    const signBody = await res.json();
    if (!signBody.isSuccess) {
      alert("failed to sign: " + signBody);
      return;
    }
    const signedBase64 = signBody.signedXmlData;
    const signed = new TextDecoder().decode(
      Uint8Array.from(atob(signedBase64), (c) => c.charCodeAt(0)),
    );
    const clinicInfo = await getClinicInfo();
    const kikancode =
      ClinicInfoWrapper.fromModel(clinicInfo).getShohouKikancode();
    const resultString = await registerPresc(signed, kikancode, "1");
    const register: RegisterResult = JSON.parse(resultString);
    if (register.XmlMsg.MessageBody?.CsvCheckResultList) {
      const list = register.XmlMsg.MessageBody.CsvCheckResultList;
      if (list.length > 0) {
        const ms = list.map((item) => item.ResultMessage).join("\n");
        alert(ms);
      }
    }
    const accessCode = register.XmlMsg.MessageBody?.AccessCode;
    const newPrescriptionId = register.XmlMsg.MessageBody?.PrescriptionId;
    if (newPrescriptionId == undefined) {
      throw new Error("undefined prescriptionId");
    }
    // update text
    const updatedShohou: PrescInfoData = { ...shohou, 引換番号: accessCode };
    const orig: ModelText = await getText(textId);
    const wrap = TextWrapper.fromModel(orig);
    wrap.setMemo({
      kind: "shohou",
      shohou: updatedShohou,
      prescriptionId: newPrescriptionId,
    });
    const newText = wrap.getModel();
    await updateText(newText);
    void dispatch({ type: "update-text", visitId, text: newText });

    // save hikae
    const hikaeResultString = await shohouHikae(kikancode, newPrescriptionId);
    const hikaeResult: HikaeResult = JSON.parse(hikaeResultString);
    const hikaeErr = checkShohouResult(hikaeResult);
    if (hikaeErr) {
      alert(hikaeErr);
    } else {
      const base64 =
        hikaeResult.XmlMsg.MessageBody.PrescriptionReferenceInformationFile;
      const filename = shohouHikaeFilename(newPrescriptionId);
      await decodeBase64ToFile(filename, base64);
    }
    await dispatch({ type: "set-new-presc-printed", textId, printed: true })
    onClose();
  }

  async function handleStatus() {
    const next = !showStatus;
    setShowStatus(next);
    if (next && prescriptionId) {
      const clinicInfo = await getClinicInfo();
      const kikancode =
        ClinicInfoWrapper.fromModel(clinicInfo).getShohouKikancode();
      const result = await prescStatus(kikancode, prescriptionId);
      setStatusResult(result);
    }
  }

  function handleHikae() {
    const prescriptionId = memo.prescriptionId;
    if (!prescriptionId) {
      return;
    }
    let filename = shohouHikaeFilename(prescriptionId);
    let url = portalTmpFileUrl(filename);
    window.open(url, "_blank");
  }

  async function handleUnregister() {
    async function cancelIssue() {
      const newShohou: PrescInfoData = { ...shohou, 引換番号: undefined };
      const orig: ModelText = await getText(textId);
      const wrap = TextWrapper.fromModel(orig);
      wrap.setMemo({
        kind: "shohou",
        shohou: newShohou,
        prescriptionId: undefined,
      });
      const newText = wrap.getModel();
      await updateText(newText);
      void dispatch({ type: "update-text", visitId, text: newText });
    }

    if (!confirm("この処方の発行を取消ていいですか？")) {
      return;
    }
    const prescriptionId = memo.prescriptionId;
    if (!prescriptionId) {
      console.log("cannot happen (empty presctiptionId)");
      return;
    }
    const clinicInfo: ClinicInfo = await getClinicInfo();
    const kikancode =
      ClinicInfoWrapper.fromModel(clinicInfo).getShohouKikancode();
    const result = await unregisterPresc(kikancode, prescriptionId);
    if (
      result.XmlMsg.MessageHeader.SegmentOfResult === "1" &&
      result.XmlMsg.MessageBody.ProcessingResultStatus === "1"
    ) {
      await cancelIssue();
      return;
    }
    if (
      result.XmlMsg.MessageHeader.SegmentOfResult === "1" &&
      result.XmlMsg.MessageBody.ProcessingResultStatus === "2" &&
      result.XmlMsg.MessageBody.ProcessingResultCode === "EPSB1032W"
    ) {
      const status = await prescStatus(kikancode, prescriptionId);
      if (
        status.XmlMsg.MessageBody.PrescriptionStatus ===
        "当該処方箋は処方箋取消されています。"
      ) {
        await cancelIssue();
        return;
      }
    }
    let msg =
      result.XmlMsg.MessageHeader.ErrorMessage ||
      result.XmlMsg.MessageBody.ProcessingResultMessage;
    alert(`エラー：${msg}`);
  }

  return (
    <div className="mb-2.5 border border-gray-400 rounded-md p-2">
      <div>{prolog}</div>
      <div>Ｒｐ）</div>
      <GroupsDisp groups={shohou.RP剤情報グループ} />
      {(shohou.備考レコード ?? []).map((rec, i) => (
        <div key={i}>備考：{rec.備考}</div>
      ))}
      {shohou.使用期限年月日 && (
        <div>
          使用期限：
          {DateWrapper.fromOnshiDate(shohou.使用期限年月日).render(
            (d) => `${d.year}年${d.month}月${d.day}日（${d.youbi}）`,
          )}
        </div>
      )}
      {(shohou.提供情報レコード?.提供診療情報レコード ?? []).map((rec, i) => (
        <div key={i}>
          診療情報：{rec.薬品名称 && <>（{rec.薬品名称}）</>}
          {rec.コメント}
        </div>
      ))}
      {(shohou.提供情報レコード?.検査値データ等レコード ?? []).map((rec, i) => (
        <div key={i}>検査値等：{rec.検査値データ等}</div>
      ))}
      {shohou.引換番号 != undefined && <div>引換番号：{shohou.引換番号}</div>}
      <div className="flex flex-wrap items-center gap-2 mt-1">
        {!memo.shohou.引換番号 && <AppLink onClick={handleEdit}>編集</AppLink>}
        {!memo.shohou.引換番号 && <AppLink onClick={handlePrint}>印刷</AppLink>}
        {!memo.shohou.引換番号 && <AppLink onClick={handleRegister}>発行</AppLink>}
        {!memo.shohou.引換番号 && <AppLink onClick={handleDelete}>削除</AppLink>}
        {memo.prescriptionId && <AppLink onClick={handleHikae}>控え</AppLink>}
        {memo.prescriptionId && <AppLink onClick={handleStatus}>状態</AppLink>}
        {memo.prescriptionId && (
          <AppLink onClick={handleUnregister}>発行取消</AppLink>
        )}
        <AppLink onClick={() => setShowCode((s) => !s)}>コード</AppLink>
        <AppLink onClick={handleCopy}>コピー</AppLink>
        <AppLink onClick={handleOldShohou}>旧処方に</AppLink>
        <AppLink onClick={handleCopyText}>テキストコピー</AppLink>
        <AppLink onClick={onClose}>キャンセル</AppLink>
      </div>
      {showStatus && statusResult && (
        <div className="mt-2 p-2 border border-gray-300 rounded-md">
          <div>処方ＩＤ：{prescriptionId}</div>
          <div>{statusResult.XmlMsg.MessageBody.PrescriptionStatus}</div>
          {statusResult.XmlMsg.MessageBody.ReceptionPharmacyName && (
            <>
              <div>
                {statusResult.XmlMsg.MessageBody.ReceptionPharmacyName}
                {statusResult.XmlMsg.MessageBody.ReceptionPharmacyCode &&
                  `（${statusResult.XmlMsg.MessageBody.ReceptionPharmacyCode}）`}
              </div>
              <div>
                {statusResult.XmlMsg.MessageBody.MessageFlg === "2" &&
                  "伝達事項あり"}
              </div>
            </>
          )}
        </div>
      )}
      {showCode && (
        <div className="mt-2 p-2 border border-gray-300 rounded-md bg-[#f7fafc]">
          <div className="font-bold mb-1">
            電子処方箋コード
          </div>
          <pre className="text-xs whitespace-pre-wrap overflow-x-auto">
            {createPrescInfo(shohou)}
          </pre>
        </div>
      )}
      {showEditor && currentPatientId != null && (
        <DenshiEditorDialog
          patientId={currentPatientId}
          // validate={validatePrescInfoForSaving}
          onEnter={async (data) => {
            const orig: ModelText = await getText(textId);
            const wrap = TextWrapper.fromModel(orig);
            if (data.引換番号) {
              alert("Cannot happen: 引換番号 not empty");
              return;
            }
            wrap.setMemo({
              kind: "shohou",
              shohou: data,
              prescriptionId: undefined,
            });
            const newText = wrap.getModel();
            await updateText(newText);
            await dispatch({ type: "update-text", visitId, text: newText });
            await dispatch({ type: "set-new-presc-printed", textId, printed: false });
            onClose();
          }}
          onCancel={() => onClose()}
        />
      )}
      <AppDialog
        open={registerErrorMessage !== null}
        onClose={() => setRegisterErrorMessage(null)}
        title="発行エラー"
        className="max-w-[500px]"
        footer={
          <>
            <AppButton size="sm" onClick={() => setRegisterErrorMessage(null)}>
              中止
            </AppButton>
            <AppButton
              size="sm"
              variant="outline"
              className="text-[#e53e3e]"
              onClick={async () => {
                setRegisterErrorMessage(null);
                await doRegister();
              }}
            >
              強行発行
            </AppButton>
          </>
        }
      >
        <div className="whitespace-pre-wrap text-[#c53030]">
          {registerErrorMessage}
        </div>
      </AppDialog>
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
          onClose();
        }}
        onPrint={async () => {
          if (currentVisitId === visitId) {
            await dispatch({ type: "set-new-presc-printed", textId, printed: true });
          }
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
    </div>
  );
}
