import { useState } from "react";
import { getConfig, getVisit, updateVisit } from "@/lib/api";
import { useExamState, useExamDispatch } from "./exam-state";
import CashierDialog from "./CashierDialog";
import CashierHokengaiDialog from "./CashierHokengaiDialog";
import SearchTextDialog from "./SearchTextDialog";
import PrescHistoryDialog from "./PrescHistoryDialog";
import PatientMemoEditorDialog from "./PatientMemoEditorDialog";
import MailDialog from "./MailDialog";
import UploadImageDialog from "./UploadImageDialog";
import ImageListDialog from "./ImageListDialog";
import PrescListDialog from "./PrescListDialog";
import RegisterExamDialog from "./RegisterExamDialog";
import { issueRyouyouKeikakusho } from "@/lib/ryouyou-keikakusho/issue-ryouyou-keikakusho";
import { toaster } from "@/lib/toaster";
import type { Visit } from "@/lib/models/visit";
import AppButton from "@/components/ui-app/AppButton";
import AppLink from "@/components/ui-app/AppLink";

interface PatientMenuProps {
  patientId: number;
}

export default function PatientMenu({ patientId }: PatientMenuProps) {
  const examState = useExamState();
  const dispatch = useExamDispatch();
  const [showCashier, setShowCashier] = useState(false);
  const [hokengaiVisit, setHokengaiVisit] = useState<Visit | null>(null);
  const [showSearchText, setShowSearchText] = useState(false);
  const [showPrescHistory, setShowPrescHistory] = useState(false);
  const [showMemoEditor, setShowMemoEditor] = useState(false);
  const [mailState, setMailState] = useState<{ to: string; from: string } | null>(null);
  const [showUploadImage, setShowUploadImage] = useState(false);
  const [showImageList, setShowImageList] = useState(false);
  const [showPrescList, setShowPrescList] = useState(false);
  const [showRegisterExam, setShowRegisterExam] = useState(false);

  function hasHokengai(visit: Visit): boolean {
    const attr = visit.attributes as Record<string, unknown> | undefined;
    if (!attr) return false;
    const hokengai = attr.hokengai;
    return Array.isArray(hokengai) && typeof hokengai[0] === "string" && hokengai[0] !== "";
  }

  async function handleCashierClick() {
    const visitId = examState.currentVisitId;
    if (!visitId) return;
    const visit = await getVisit(visitId);
    if (
      visit.shahokokuhoId === 0 &&
      visit.koukikoureiId === 0 &&
      !hasHokengai(visit)
    ) {
      setHokengaiVisit(visit);
    } else {
      setShowCashier(true);
    }
  }

  async function handleHokengaiEnter(name: string) {
    if (hokengaiVisit) {
      const attr = (hokengaiVisit.attributes ?? {}) as Record<string, unknown>;
      const updated: Visit = {
        ...hokengaiVisit,
        attributes: { ...attr, hokengai: [name] },
      };
      await updateVisit(updated);
    }
    setHokengaiVisit(null);
    setShowCashier(true);
  }

  async function handleExamRegistered(visitId: number, onshiConfirmed: boolean) {
    setShowRegisterExam(false);
    if (onshiConfirmed) {
      await dispatch({ type: "set-onshi-confirmed", visitId });
    }
    await dispatch({ type: "reload-all-visits" });
    await dispatch({ type: "start-patient", patientId, visitId });
  }

  return (
    <div className="flex items-center gap-2">
      <AppButton
        size="sm"
        onClick={() => void handleCashierClick()}
        disabled={!examState.currentVisitId}
      >
        会計
      </AppButton>
      {hokengaiVisit && (
        <CashierHokengaiDialog
          isOpen={hokengaiVisit !== null}
          onClose={() => setHokengaiVisit(null)}
          onEnter={(name) => void handleHokengaiEnter(name)}
        />
      )}
      {showCashier && examState.currentVisitId !== 0 && (
        <CashierDialog
          isOpen={showCashier}
          visitId={examState.currentVisitId}
          onClose={() => setShowCashier(false)}
          onEndPatient={async (charge, mishuu) => {
            await dispatch({ type: "end-patient", charge, mishuu });
          }}
        />
      )}
      <AppButton
        size="sm"
        onClick={() => void dispatch({ type: "end-patient", charge: undefined })}
      >
        患者終了
      </AppButton>
      <AppLink onClick={() => setShowRegisterExam(true)}>診察登録</AppLink>
      {showRegisterExam && (
        <RegisterExamDialog
          isOpen={showRegisterExam}
          onClose={() => setShowRegisterExam(false)}
          patientId={patientId}
          onRegistered={(visitId, confirmed) => void handleExamRegistered(visitId, confirmed)}
        />
      )}
      <AppLink onClick={() => setShowSearchText(true)}>文章検索</AppLink>
      {showSearchText && examState.currentPatient && (
        <SearchTextDialog
          isOpen={showSearchText}
          onClose={() => setShowSearchText(false)}
          patient={examState.currentPatient}
        />
      )}
      <AppLink onClick={() => setShowPrescHistory(true)}>処方履歴</AppLink>
      {showPrescHistory && examState.currentPatient && (
        <PrescHistoryDialog
          isOpen={showPrescHistory}
          onClose={() => setShowPrescHistory(false)}
          patient={examState.currentPatient}
        />
      )}
      <AppLink onClick={() => setShowMemoEditor(true)}>メモ編集</AppLink>
      {showMemoEditor && examState.currentPatient && (
        <PatientMemoEditorDialog
          isOpen={showMemoEditor}
          onClose={() => setShowMemoEditor(false)}
          patient={examState.currentPatient}
        />
      )}
      <AppLink onClick={async () => {
        if (!examState.currentPatient) return;
        const memo = examState.currentPatient.memo as Record<string, string> | undefined;
        const to = memo?.email;
        if (!to) {
          alert("患者のメールアドレスが登録されていません。");
          return;
        }
        const fromConfig = await getConfig("doctor-email");
        const from = typeof fromConfig === "string" ? fromConfig : "";
        if (!from) {
          alert("医師のメールアドレスが登録されていません。\n設定画面のConfig編集で「doctor-email」を追加してください。");
          return;
        }
        setMailState({ to, from });
      }}>メール送信</AppLink>
      {mailState && (
        <MailDialog
          isOpen={mailState !== null}
          onClose={() => setMailState(null)}
          initTo={mailState.to}
          initFrom={mailState.from}
        />
      )}
      <AppLink onClick={() => setShowUploadImage(true)}>画像保存</AppLink>
      {showUploadImage && (
        <UploadImageDialog
          isOpen={showUploadImage}
          onClose={() => setShowUploadImage(false)}
          patientId={patientId}
        />
      )}
      <AppLink onClick={() => setShowImageList(true)}>画像一覧</AppLink>
      {showImageList && (
        <ImageListDialog
          isOpen={showImageList}
          onClose={() => setShowImageList(false)}
          patientId={patientId}
        />
      )}
      <AppLink onClick={() => setShowPrescList(true)}>処方一覧</AppLink>
      {showPrescList && examState.currentPatient && (
        <PrescListDialog
          isOpen={showPrescList}
          onClose={() => setShowPrescList(false)}
          patient={examState.currentPatient}
        />
      )}
      <AppLink onClick={async () => {
        if (examState.currentPatient) {
          const done = await issueRyouyouKeikakusho(examState.currentPatient);
          if (done) {
            toaster.create({
              title: "療養計画書の発行が完了しました",
              type: "success",
              duration: 3000,
            });
          }
        }
      }}>療養計画書発行</AppLink>
    </div>
  );
}
