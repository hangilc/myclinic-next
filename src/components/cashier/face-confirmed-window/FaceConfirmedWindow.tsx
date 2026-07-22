"use client";

import { useState } from "react";
import type { OnshiResult } from "@/lib/onshi-result/result";
import type { Shahokokuho } from "@/lib/models/shahokokuho";
import type { Koukikourei } from "@/lib/models/koukikourei";
import type { Kouhi } from "@/lib/models/kouhi";
import type { HokenIdSet } from "@/lib/models/hoken-id-set";
import {
  startVisitWithHoken,
  setOnshi,
  postHotline,
  updatePatient,
} from "@/lib/api";
import {
  OnshiPatient,
  resolveHokenToState,
  type FaceConfirmState,
} from "@/lib/onshi/face-confirm-window";
import { ShahokokuhoWrapper } from "@/lib/wrappers/shahokokuho-wrapper";
import { KoukikoureiWrapper } from "@/lib/wrappers/koukikourei-wrapper";
import type { Patient } from "@/lib/models/patient";
import SelectExistingPatientDialog from "./SelectExistingPatientDialog";
import RegisterOnshiPatientDialog from "./RegisterOnshiPatientDialog";
import AppDialog from "@/components/ui-app/AppDialog";
import AppButton from "@/components/ui-app/AppButton";
import AppLink from "@/components/ui-app/AppLink";

interface FaceConfirmedWindowProps {
  isOpen: boolean;
  result: OnshiResult;
  initialState: FaceConfirmState;
  admin?: boolean;
  onClose: () => void;
  onRegister?: () => void;
}

function buildHokenIdSet(
  hoken: Shahokokuho | Koukikourei,
  kouhiList: Kouhi[],
): HokenIdSet {
  const isShaho = "shahokokuhoId" in hoken;
  return {
    shahokokuhoId: isShaho ? hoken.shahokokuhoId : 0,
    koukikoureiId: !isShaho ? hoken.koukikoureiId : 0,
    roujinId: 0,
    kouhi1Id: kouhiList[0]?.kouhiId ?? 0,
    kouhi2Id: kouhiList[1]?.kouhiId ?? 0,
    kouhi3Id: kouhiList[2]?.kouhiId ?? 0,
  };
}

export default function FaceConfirmedWindow({
  isOpen,
  result,
  initialState,
  admin = false,
  onClose,
  onRegister,
}: FaceConfirmedWindowProps) {
  const [state, setState] = useState<FaceConfirmState>(initialState);
  const [showSelectExisting, setShowSelectExisting] = useState(false);
  const [showNotNewPatient, setShowNotNewPatient] = useState(false);
  const [showRegisterNew, setShowRegisterNew] = useState(false);

  async function doSelectExistingPatient(patient: Patient) {
    setShowSelectExisting(false);
    if (state.kind !== "patient-not-found") return;
    const onshiName = state.resultItem.name;
    let updated = patient;
    if (patient.memo?.["onshi-name"] !== onshiName) {
      updated = {
        ...patient,
        memo: { ...(patient.memo ?? {}), "onshi-name": onshiName },
      };
      try {
        await updatePatient(updated);
      } catch (e) {
        setState({
          kind: "failure",
          message:
            "オン資名の保存に失敗しました: " +
            (e instanceof Error ? e.message : String(e)),
        });
        return;
      }
    }
    const next = await resolveHokenToState(updated, state.resultItem);
    setState(next);
  }

  async function doRegisteredNewPatient(patient: Patient) {
    setShowRegisterNew(false);
    if (state.kind !== "patient-not-found") return;
    const next = await resolveHokenToState(patient, state.resultItem);
    setState(next);
  }

  async function doRegisterVisit() {
    if (state.kind !== "resolved") return;
    try {
      const hokenIdSet = buildHokenIdSet(state.hoken, state.kouhiList);
      const visit = await startVisitWithHoken(
        state.patient.patientId,
        hokenIdSet,
      );
      await setOnshi({
        visitId: visit.visitId,
        kakunin: JSON.stringify(result.toJSON()),
      });
      void postHotline({
        sender: "reception",
        recipient: "practice",
        message: `[Bot] ${state.patient.lastName}${state.patient.firstName}様の診察をマイナンバーカードで受け付けました。`,
      });
      onClose();
      onRegister?.();
    } catch (e) {
      setState({
        kind: "failure",
        message:
          "診察登録に失敗しました: " +
          (e instanceof Error ? e.message : String(e)),
      });
    }
  }

  const resultItem =
    result.resultList.length === 1 ? result.resultList[0] : undefined;
  const onshiPatient = resultItem ? new OnshiPatient(resultItem) : undefined;

  return (
    <>
      <AppDialog
        open={isOpen}
        onClose={onClose}
        title={`顔認証完了（${stateSubtitle(state)}）`}
        className="max-w-[360px]"
        dismissible={false}
      >
        {state.kind !== "resolved" && (
          <div className="relative border border-gray-400 mt-[1.5em] mb-2.5 pt-[1.5em] px-2.5 pb-2.5">
            <div className="absolute -top-[1em] left-2.5 bg-white border border-gray-400 px-2 py-1 text-sm">
              資格確認内容
            </div>
            {onshiPatient && (
              <>
                <div>
                  {onshiPatient.fullName()} （{onshiPatient.fullYomi()}）{" "}
                  {onshiPatient.birthdayRep()}生
                </div>
                {resultItem?.insurerNumber && (
                  <div>保険者：{resultItem.insurerNumber}</div>
                )}
              </>
            )}
          </div>
        )}

        <div className="px-2 py-2">{renderStateMessage(state)}</div>

        {state.kind === "resolved" && !admin && (
          <div className="mx-2 mb-2 px-2 py-1 text-sm text-[#276749] bg-[#f0fff4] border border-[#c6f6d5] rounded-sm">
            公費受給者証などがある場合は、管理者にその旨を連絡してください。
          </div>
        )}

        <div className="flex justify-end items-center gap-2 mt-2">
          {renderStateCommands(state, {
            admin,
            onClose,
            setState,
            onRegisterVisit: doRegisterVisit,
            onOpenSelectExisting: () => setShowSelectExisting(true),
            onNotNewPatient: () => setShowNotNewPatient(true),
            onRegisterNewPatient: () => setShowRegisterNew(true),
          })}
        </div>
      </AppDialog>
      {state.kind === "patient-not-found" && showSelectExisting && (
        <SelectExistingPatientDialog
          isOpen={true}
          candidates={state.candidates}
          onSelect={(p) => void doSelectExistingPatient(p)}
          onClose={() => setShowSelectExisting(false)}
        />
      )}
      {state.kind === "patient-not-found" && showRegisterNew && onshiPatient && (
        <RegisterOnshiPatientDialog
          isOpen={true}
          onshiPatient={onshiPatient}
          onClose={() => setShowRegisterNew(false)}
          onEntered={(p) => void doRegisteredNewPatient(p)}
        />
      )}
      {showNotNewPatient && onshiPatient && (
        <AppDialog
          open={true}
          onClose={() => setShowNotNewPatient(false)}
          title="顔認証登録失敗"
          className="max-w-sm"
          hideClose
          footer={
            <>
              <AppButton
                size="sm"
                variant="primary"
                onClick={() => {
                  setShowNotNewPatient(false);
                  onClose();
                }}
              >
                了解
              </AppButton>
              <AppButton
                size="sm"
                variant="outline"
                onClick={() => setShowNotNewPatient(false)}
              >
                キャンセル
              </AppButton>
            </>
          }
        >
          <div>
            顔認証登録に失敗しました。管理者に「
            {onshiPatient.fullName()}
            様の顔認証登録に失敗しました。」と伝えてください。
          </div>
        </AppDialog>
      )}
    </>
  );
}

function hokenRep(hoken: Shahokokuho | Koukikourei): string {
  return "shahokokuhoId" in hoken
    ? ShahokokuhoWrapper.fromModel(hoken).rep()
    : KoukikoureiWrapper.fromModel(hoken).rep();
}

function stateSubtitle(state: FaceConfirmState): string {
  switch (state.kind) {
    case "initial":
      return "処理中";
    case "patient-not-found":
      return "該当患者なし";
    case "resolved":
      return "確認済み";
    case "failure":
      return "失敗";
  }
}

function renderStateMessage(state: FaceConfirmState) {
  switch (state.kind) {
    case "initial":
      return <div>処理中...</div>;
    case "patient-not-found":
      return <div>該当患者なし</div>;
    case "resolved":
      return (
        <div className="flex flex-col gap-1">
          <div className="text-lg font-bold">
            ({state.patient.patientId}) {state.patient.lastName}
            {state.patient.firstName}
          </div>
          <div>
            {hokenRep(state.hoken)}
            {state.isNewHoken && "（新規登録）"}
          </div>
          {state.kouhiList.map((k) => (
            <div key={k.kouhiId}>公費 {k.futansha}</div>
          ))}
        </div>
      );
    case "failure":
      return <div className="text-[#c53030]">{state.message}</div>;
  }
}

function renderStateCommands(
  state: FaceConfirmState,
  ctx: {
    admin: boolean;
    onClose: () => void;
    setState: (s: FaceConfirmState) => void;
    onRegisterVisit: () => void;
    onOpenSelectExisting: () => void;
    onNotNewPatient: () => void;
    onRegisterNewPatient: () => void;
  },
) {
  const closeBtn = (
    <AppButton key="close" size="sm" variant="outline" onClick={ctx.onClose}>
      閉じる
    </AppButton>
  );
  switch (state.kind) {
    case "initial":
      return null;
    case "patient-not-found":
      return [
        <AppButton
          key="register-new"
          size="sm"
          variant="primary"
          onClick={ctx.onRegisterNewPatient}
        >
          新規患者登録
        </AppButton>,
        ctx.admin ? (
          <AppButton
            key="select-existing"
            size="sm"
            onClick={ctx.onOpenSelectExisting}
          >
            該当患者選択
          </AppButton>
        ) : (
          <AppButton
            key="not-new-patient"
            size="sm"
            onClick={ctx.onNotNewPatient}
          >
            新規患者でありません
          </AppButton>
        ),
      ];
    case "resolved":
      return (
        <>
          {ctx.admin && (
            <AppLink
              key="kouhi"
              className="text-sm text-[#2b6cb0]"
              onClick={() => alert("公費管理: 未実装")}
            >
              公費管理
            </AppLink>
          )}
          <AppButton
            key="register"
            size="sm"
            variant="primary"
            onClick={() => void ctx.onRegisterVisit()}
          >
            診察登録
          </AppButton>
          {closeBtn}
        </>
      );
    case "failure":
      return closeBtn;
  }
}
