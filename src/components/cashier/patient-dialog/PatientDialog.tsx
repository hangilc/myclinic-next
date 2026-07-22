"use client";

import { useEffect, useState } from "react";
import type { Patient } from "@/lib/models/patient";
import type { Shahokokuho } from "@/lib/models/shahokokuho";
import type { Koukikourei } from "@/lib/models/koukikourei";
import type { Kouhi } from "@/lib/models/kouhi";
import { ShahokokuhoWrapper } from "@/lib/wrappers/shahokokuho-wrapper";
import { KoukikoureiWrapper } from "@/lib/wrappers/koukikourei-wrapper";
import { KouhiWrapper } from "@/lib/wrappers/kouhi-wrapper";
import EditPatientDialog from "./EditPatientDialog";
import StartVisitDialog from "./StartVisitDialog";
import HokenInfoDialog from "./HokenInfoDialog";
import HokenHistoryDialog from "./HokenHistoryDialog";
import RecordList from "./RecordList";
import ShahokokuhoFormDialog from "./ShahokokuhoForm";
import KoukikoureiFormDialog from "./KoukikoureiForm";
import KouhiFormDialog from "./KouhiForm";
import {
  PatientDialogProvider,
  usePatientDialogState,
} from "./PatientDialogContext";
import AppDialog from "@/components/ui-app/AppDialog";
import AppButton from "@/components/ui-app/AppButton";
import AppLink from "@/components/ui-app/AppLink";

interface PatientDialogProps {
  isOpen: boolean;
  patient: Patient;
  onClose: () => void;
  onUpdated?: () => void;
}

type SubView =
  | { kind: "none" }
  | { kind: "edit" }
  | { kind: "startVisit" }
  | { kind: "hokenInfo"; hoken: Shahokokuho | Koukikourei | Kouhi }
  | { kind: "hokenHistory" }
  | { kind: "records" }
  | { kind: "newShahokokuho" }
  | { kind: "newKoukikourei" }
  | { kind: "newKouhi" };

function sexRep(sex: string): string {
  return sex === "M" ? "男" : sex === "F" ? "女" : "??";
}

function formatBirthday(birthday: string): string {
  if (!birthday) return "";
  const [y, m, d] = birthday.split("-");
  return `${y}年${parseInt(m)}月${parseInt(d)}日`;
}

function hokenItemRep(h: Shahokokuho | Koukikourei | Kouhi): string {
  if ("shahokokuhoId" in h) return ShahokokuhoWrapper.fromModel(h).rep();
  if ("koukikoureiId" in h) return KoukikoureiWrapper.fromModel(h).rep();
  return KouhiWrapper.fromModel(h).rep();
}

function isNonKouhi(h: Shahokokuho | Koukikourei | Kouhi): boolean {
  return "shahokokuhoId" in h || "koukikoureiId" in h;
}

export default function PatientDialog({
  isOpen,
  patient: initialPatient,
  onClose,
  onUpdated,
}: PatientDialogProps) {
  return (
    <PatientDialogProvider initialPatient={initialPatient} onPatientChanged={onUpdated}>
      <PatientDialogContent isOpen={isOpen} onClose={onClose} onUpdated={onUpdated} />
    </PatientDialogProvider>
  );
}

interface PatientDialogContentProps {
  isOpen: boolean;
  onClose: () => void;
  onUpdated?: () => void;
}

function PatientDialogContent({
  isOpen,
  onClose,
  onUpdated,
}: PatientDialogContentProps) {
  const { patient, validHokenList } = usePatientDialogState();
  const [subView, setSubView] = useState<SubView>({ kind: "none" });

  useEffect(() => {
    if (!isOpen) return;
    setSubView({ kind: "none" });
  }, [isOpen]);

  const allCurrentHoken: (Shahokokuho | Koukikourei | Kouhi)[] = validHokenList
    .filter((h) => h.kind !== "roujin")
    .map((h) => h.value as Shahokokuho | Koukikourei | Kouhi);

  useEffect(() => {
    if (subView.kind !== "hokenInfo") return;
    const old = subView.hoken;
    let updated: Shahokokuho | Koukikourei | Kouhi | undefined;
    for (const h of validHokenList) {
      if (h.kind === "shahokokuho" && "shahokokuhoId" in old &&
          h.value.shahokokuhoId === old.shahokokuhoId) {
        updated = h.value;
        break;
      }
      if (h.kind === "koukikourei" && "koukikoureiId" in old &&
          h.value.koukikoureiId === old.koukikoureiId) {
        updated = h.value;
        break;
      }
      if (h.kind === "kouhi" && "kouhiId" in old &&
          h.value.kouhiId === old.kouhiId) {
        updated = h.value;
        break;
      }
    }
    if (!updated) {
      setSubView({ kind: "none" });
    } else if (updated !== old) {
      setSubView({ kind: "hokenInfo", hoken: updated });
    }
  }, [validHokenList, subView]);

  const nonKouhiCount = allCurrentHoken.filter(isNonKouhi).length;

  return (
    <>
      <AppDialog
        open={isOpen && subView.kind === "none"}
        onClose={onClose}
        title="患者情報"
        className="max-w-sm text-lg"
      >
        <div className="flex flex-col gap-1">
          <div className="grid grid-cols-[auto_1fr] gap-0 leading-[1.4]">
            <div className="text-right mr-2">患者番号</div>
            <div>{patient.patientId}</div>
            <div className="text-right mr-2">氏名</div>
            <div>{patient.lastName} {patient.firstName}</div>
            <div className="text-right mr-2">よみ</div>
            <div>{patient.lastNameYomi} {patient.firstNameYomi}</div>
            <div className="text-right mr-2">生年月日</div>
            <div>{formatBirthday(patient.birthday)}</div>
            <div className="text-right mr-2">性別</div>
            <div>{sexRep(patient.sex)}性</div>
            <div className="text-right mr-2">住所</div>
            <div>{patient.address}</div>
            <div className="text-right mr-2">電話番号</div>
            <div>{patient.phone}</div>
          </div>

          <div className="mt-2">
            {allCurrentHoken.map((h, i) => (
              <AppLink
                key={i}
                className="mr-2"
                onClick={() => setSubView({ kind: "hokenInfo", hoken: h })}
              >
                {hokenItemRep(h)}
              </AppLink>
            ))}
            {nonKouhiCount > 1 && (
              <div className="text-[#e53e3e]">
                有効な保険証が重複しています。修正してください。
              </div>
            )}
          </div>

          <div className="flex items-center justify-end gap-2">
            <AppButton size="sm" onClick={() => setSubView({ kind: "startVisit" })}>
              診察受付
            </AppButton>
            <AppButton size="sm" variant="outline" onClick={onClose}>
              閉じる
            </AppButton>
          </div>

          <div className="flex flex-wrap items-center gap-1">
            <AppLink onClick={() => setSubView({ kind: "edit" })}>編集</AppLink>
            <span>|</span>
            <AppLink onClick={() => setSubView({ kind: "newShahokokuho" })}>新規社保国保</AppLink>
            <span>|</span>
            <AppLink onClick={() => setSubView({ kind: "newKoukikourei" })}>新規後期高齢</AppLink>
            <span>|</span>
            <AppLink onClick={() => setSubView({ kind: "newKouhi" })}>新規公費</AppLink>
            <span>|</span>
            <AppLink onClick={() => setSubView({ kind: "hokenHistory" })}>保険履歴</AppLink>
            <span>|</span>
            <AppLink onClick={() => setSubView({ kind: "records" })}>診療録</AppLink>
          </div>
        </div>
      </AppDialog>

      {subView.kind === "edit" && (
        <EditPatientDialog
          isOpen={true}
          onClose={() => setSubView({ kind: "none" })}
          onDeleted={() => {
            onUpdated?.();
            onClose();
          }}
        />
      )}
      {subView.kind === "startVisit" && (
        <StartVisitDialog
          isOpen={true}
          onClose={() => setSubView({ kind: "none" })}
          onStarted={() => {
            onUpdated?.();
            onClose();
          }}
        />
      )}
      {subView.kind === "hokenInfo" && (
        <HokenInfoDialog
          isOpen={true}
          hoken={subView.hoken}
          onClose={() => setSubView({ kind: "none" })}
        />
      )}
      {subView.kind === "hokenHistory" && (
        <HokenHistoryDialog
          isOpen={true}
          onClose={() => setSubView({ kind: "none" })}
        />
      )}
      {subView.kind === "records" && (
        <RecordList
          isOpen={true}
          onClose={() => setSubView({ kind: "none" })}
        />
      )}
      {subView.kind === "newShahokokuho" && (
        <ShahokokuhoFormDialog
          isOpen={true}
          onClose={() => setSubView({ kind: "none" })}
        />
      )}
      {subView.kind === "newKoukikourei" && (
        <KoukikoureiFormDialog
          isOpen={true}
          onClose={() => setSubView({ kind: "none" })}
        />
      )}
      {subView.kind === "newKouhi" && (
        <KouhiFormDialog
          isOpen={true}
          onClose={() => setSubView({ kind: "none" })}
        />
      )}
    </>
  );
}
