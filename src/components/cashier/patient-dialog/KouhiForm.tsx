"use client";

import DatePickerPanel from "@/components/date-picker/DatePicker";
import { useEffect, useRef, useState } from "react";
import {
  batchCountHokenUsage,
  enterKouhi,
  getKouhi,
  kouhiUsage,
  listAllHoken,
  updateKouhi,
} from "@/lib/api";
import type { Kouhi } from "@/lib/models/kouhi";
import type { Shahokokuho } from "@/lib/models/shahokokuho";
import type { Koukikourei } from "@/lib/models/koukikourei";
import EditableDate from "@/components/EditableDate";
import { DateWrapper } from "@/lib/date-wrapper";
import {
  usePatientDialogDispatch,
  usePatientDialogState,
} from "./PatientDialogContext";
import ConflictDialog from "./ConflictDialog";
import { checkConflict, type FieldDiff, type FieldSpec } from "./conflict";
import HokenDisplay from "./HokenDisplay";
import { ShahokokuhoWrapper } from "@/lib/wrappers/shahokokuho-wrapper";
import { KoukikoureiWrapper } from "@/lib/wrappers/koukikourei-wrapper";
import { KouhiWrapper } from "@/lib/wrappers/kouhi-wrapper";
import AppDialog from "@/components/ui-app/AppDialog";
import AppButton from "@/components/ui-app/AppButton";
import AppInput from "@/components/ui-app/AppInput";
import AppLink from "@/components/ui-app/AppLink";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";

// TODO: remove conflict check after migrating updateKouhi to server-side
// version compare-and-swap (option 1 in the design discussion).
const KOUHI_CONFLICT_FIELDS: FieldSpec<Kouhi>[] = [
  { key: "futansha", label: "負担者番号" },
  { key: "jukyuusha", label: "受給者番号" },
  { key: "validFrom", label: "期限開始" },
  { key: "validUpto", label: "期限終了" },
];

type ReferEntry =
  | { kind: "shahokokuho"; value: Shahokokuho; rep: string; usageCount: number }
  | { kind: "koukikourei"; value: Koukikourei; rep: string; usageCount: number }
  | { kind: "kouhi"; value: Kouhi; rep: string; usageCount: number };

type ReferMode = { kind: "list" } | { kind: "detail"; entry: ReferEntry };

function referBorderColor(kind: ReferEntry["kind"]): string {
  if (kind === "shahokokuho") return "#3182ce"; // blue.500
  if (kind === "koukikourei") return "#dd6b20"; // orange.500
  return "#a0aec0"; // gray.400
}

interface KouhiFormDialogProps {
  isOpen: boolean;
  init?: Kouhi;
  onClose: () => void;
}

export default function KouhiFormDialog({
  isOpen,
  init,
  onClose,
}: KouhiFormDialogProps) {
  const { patient } = usePatientDialogState();
  const dispatch = usePatientDialogDispatch();
  const [futansha, setFutansha] = useState(init?.futansha.toString() ?? "");
  const [jukyuusha, setJukyuusha] = useState(init?.jukyuusha.toString() ?? "");
  const [validFrom, setValidFrom] = useState<DateWrapper>(
    init?.validFrom ? DateWrapper.from(init.validFrom) : DateWrapper.today()
  );
  const [validUpto, setValidUpto] = useState<DateWrapper | null>(
    init?.validUpto && init.validUpto !== "0000-00-00"
      ? DateWrapper.from(init.validUpto)
      : null
  );
  const [errors, setErrors] = useState<string[]>([]);
  // Snapshot of init as it was when the dialog opened.
  const snapshotRef = useRef<Kouhi | null>(null);
  const [conflictDiffs, setConflictDiffs] = useState<FieldDiff[] | null>(null);
  const [pendingEdit, setPendingEdit] = useState<Kouhi | null>(null);
  const [referOpen, setReferOpen] = useState(false);
  const [referEntries, setReferEntries] = useState<ReferEntry[] | null>(null);
  const [referMode, setReferMode] = useState<ReferMode>({ kind: "list" });
  const [referValidUptoPickerOpen, setReferValidUptoPickerOpen] =
    useState(false);
  const [referValidUptoWarnings, setReferValidUptoWarnings] = useState<
    string[]
  >([]);

  useEffect(() => {
    if (isOpen) {
      snapshotRef.current = init ?? null;
      setConflictDiffs(null);
      setPendingEdit(null);
    }
  }, [isOpen, init]);

  function buildKouhi(): Kouhi | null {
    const errs: string[] = [];
    const futanshaNum = parseInt(futansha);
    const jukyuushaNum = parseInt(jukyuusha);
    if (isNaN(futanshaNum)) errs.push("負担者番号が数字でありません。");
    if (isNaN(jukyuushaNum)) errs.push("受給者番号が数字でありません。");
    if (errs.length > 0) {
      setErrors(errs);
      return null;
    }
    setErrors([]);
    return {
      kouhiId: init?.kouhiId ?? 0,
      futansha: futanshaNum,
      jukyuusha: jukyuushaNum,
      validFrom: validFrom.asSqlDate(),
      validUpto: validUpto ? validUpto.asSqlDate() : "0000-00-00",
      patientId: patient.patientId,
    };
  }

  async function doSave(data: Kouhi) {
    let saved: Kouhi;
    if (init) {
      await updateKouhi(data);
      saved = data;
    } else {
      saved = await enterKouhi(data);
    }
    await dispatch({ type: "update-kouhi", kouhi: saved });
    onClose();
  }

  async function handleSave() {
    const data = buildKouhi();
    if (!data) return;
    try {
      const snapshot = snapshotRef.current;
      if (init && snapshot) {
        const current = await getKouhi(init.kouhiId);
        const diffs = checkConflict(
          snapshot,
          current,
          data,
          KOUHI_CONFLICT_FIELDS
        );
        if (diffs.length > 0) {
          setPendingEdit(data);
          setConflictDiffs(diffs);
          return;
        }
      }
      await doSave(data);
    } catch (e) {
      setErrors([String(e)]);
    }
  }

  async function handleAcceptExternal() {
    if (!init) {
      setConflictDiffs(null);
      setPendingEdit(null);
      return;
    }
    try {
      const updated = await getKouhi(init.kouhiId);
      await dispatch({ type: "update-kouhi", kouhi: updated });
      setConflictDiffs(null);
      setPendingEdit(null);
      onClose();
    } catch (e) {
      setErrors([String(e)]);
      setConflictDiffs(null);
    }
  }

  async function handleForceOverwrite() {
    if (!pendingEdit) return;
    const data = pendingEdit;
    setConflictDiffs(null);
    setPendingEdit(null);
    try {
      await doSave(data);
    } catch (e) {
      setErrors([String(e)]);
    }
  }

  function handleConflictCancel() {
    setConflictDiffs(null);
    setPendingEdit(null);
  }

  async function handleReferToggle() {
    if (referOpen) {
      setReferOpen(false);
      return;
    }
    if (referEntries === null) {
      const [shahoList, koukiList, _roujinList, kouhiList] = await listAllHoken(
        patient.patientId
      );
      const [shahoCounts, koukiCounts, _roujinCounts, kouhiCounts] =
        await batchCountHokenUsage(
          shahoList.map((h) => h.shahokokuhoId),
          koukiList.map((h) => h.koukikoureiId),
          [],
          kouhiList.map((h) => h.kouhiId)
        );
      // Order: 公費 → 後期高齢 → 社保国保 (kouhi form lists same-kind first).
      const entries: ReferEntry[] = [];
      kouhiList.forEach((h) =>
        entries.push({
          kind: "kouhi",
          value: h,
          rep: KouhiWrapper.fromModel(h).rep(),
          usageCount: kouhiCounts[h.kouhiId] ?? 0,
        })
      );
      koukiList.forEach((h) =>
        entries.push({
          kind: "koukikourei",
          value: h,
          rep: KoukikoureiWrapper.fromModel(h).rep(),
          usageCount: koukiCounts[h.koukikoureiId] ?? 0,
        })
      );
      shahoList.forEach((h) =>
        entries.push({
          kind: "shahokokuho",
          value: h,
          rep: ShahokokuhoWrapper.fromModel(h).rep(),
          usageCount: shahoCounts[h.shahokokuhoId] ?? 0,
        })
      );
      setReferEntries(entries);
    }
    setReferMode({ kind: "list" });
    setReferOpen(true);
  }

  function handleReferSelect(entry: ReferEntry) {
    setReferMode({ kind: "detail", entry });
    setReferValidUptoWarnings([]);
  }

  function handleReferPaste(entry: ReferEntry) {
    if (entry.kind !== "kouhi") return;
    const h = entry.value;
    setFutansha(h.futansha.toString());
    setJukyuusha(h.jukyuusha.toString());
    setErrors([]);
  }

  // 「保険更新」: paste the selected kouhi into the form, but set validFrom
  // to the day after the selected hoken's validUpto and clear validUpto.
  // Used to renew an expired/expiring kouhi.
  function handleHokenRenew(entry: ReferEntry) {
    if (entry.kind !== "kouhi") return;
    const h = entry.value;
    if (!h.validUpto || h.validUpto === "0000-00-00") return;
    handleReferPaste(entry);
    setValidFrom(DateWrapper.fromSqlDate(h.validUpto).incDay(1));
    setValidUpto(null);
  }

  async function updateReferEntryValidUpto(newDate: DateWrapper | null) {
    if (referMode.kind !== "detail") return;
    const oldEntry = referMode.entry;
    if (oldEntry.kind !== "kouhi") return;
    setReferValidUptoWarnings([]);
    const updated: Kouhi = {
      ...oldEntry.value,
      validUpto: newDate ? newDate.asSqlDate() : "0000-00-00",
    };

    const warnings: string[] = [];

    // Check: all usage of this kouhi stays within the new term.
    // (No overlap check — kouhi runs alongside primary hoken, not exclusive.)
    try {
      const visits = await kouhiUsage(oldEntry.value.kouhiId);
      const upper =
        updated.validUpto === "0000-00-00" ? "9999-12-31" : updated.validUpto;
      for (const v of visits) {
        const visitDate = v.visitedAt.substring(0, 10);
        if (visitDate < updated.validFrom || visitDate > upper) {
          warnings.push(`期間外の使用があります：${visitDate}`);
        }
      }
    } catch (ex) {
      warnings.push(
        "使用回数の確認に失敗しました: " +
          (ex instanceof Error ? ex.message : String(ex))
      );
    }

    try {
      await updateKouhi(updated);
    } catch (ex) {
      alert(
        "更新に失敗しました: " +
          (ex instanceof Error ? ex.message : String(ex))
      );
      return;
    }
    const newEntry: ReferEntry = { ...oldEntry, value: updated };
    setReferMode({ kind: "detail", entry: newEntry });
    if (referEntries) {
      setReferEntries(
        referEntries.map((e) => (e === oldEntry ? newEntry : e))
      );
    }
    setReferValidUptoWarnings(warnings);
    await dispatch({ type: "update-kouhi", kouhi: updated });
  }

  return (
      <AppDialog
        open={isOpen}
        onClose={onClose}
        title={init ? "公費編集" : "新規公費"}
        className={`max-w-none text-lg leading-[1.4] ${referOpen ? "w-[43rem]" : "w-[20.75rem]"}`}
        footer={
          <div className="flex flex-col items-end gap-2">
            <div className="flex items-center gap-3">
              <AppLink onClick={() => void handleReferToggle()}>別保険参照</AppLink>
            </div>
            <div className="flex items-center gap-2">
              <AppButton size="sm" onClick={() => void handleSave()}>
                入力
              </AppButton>
              <AppButton size="sm" variant="outline" onClick={onClose}>
                キャンセル
              </AppButton>
            </div>
          </div>
        }
      >
        <div className="flex gap-[1.25rem] items-start">
          {referOpen && (
            <div className="w-[21rem] max-h-[500px] overflow-y-auto border border-gray-200 rounded-md p-2">
              {referMode.kind === "list" ? (
                <div className="flex flex-col gap-2">
                  {referEntries === null ? (
                    <div>読み込み中...</div>
                  ) : referEntries.length === 0 ? (
                    <div>（保険なし）</div>
                  ) : (
                    referEntries.map((entry, i) => (
                      <div
                        key={i}
                        className="border-2 rounded-md p-2"
                        style={{ borderColor: referBorderColor(entry.kind) }}
                      >
                        <div className="flex justify-between items-center mb-1">
                          <div className="font-bold">{entry.rep}</div>
                          <AppButton
                            size="xs"
                            variant="outline"
                            onClick={() => handleReferSelect(entry)}
                          >
                            選択
                          </AppButton>
                        </div>
                        <HokenDisplay hoken={entry.value} />
                        <div className="mt-1 text-sm">
                          使用回数：{entry.usageCount}
                        </div>
                      </div>
                    ))
                  )}
                </div>
              ) : (
                <div className="flex flex-col gap-2">
                  <div
                    className="border-2 rounded-md p-2"
                    style={{ borderColor: referBorderColor(referMode.entry.kind) }}
                  >
                    <div className="font-bold mb-1">{referMode.entry.rep}</div>
                    {referMode.entry.kind === "kouhi" ? (
                      <div className="grid grid-cols-[auto_1fr] gap-1 items-center leading-[1.4]">
                        <div className="text-right mr-2">種類</div>
                        <div>
                          {KouhiWrapper.fromModel(referMode.entry.value).rep()}
                        </div>
                        <div className="text-right mr-2">負担者番号</div>
                        <div>{referMode.entry.value.futansha}</div>
                        <div className="text-right mr-2">受給者番号</div>
                        <div>{referMode.entry.value.jukyuusha}</div>
                        <div className="text-right mr-2">期限開始</div>
                        <div>
                          {referMode.entry.value.validFrom &&
                          referMode.entry.value.validFrom !== "0000-00-00"
                            ? DateWrapper.from(
                                referMode.entry.value.validFrom
                              ).format1()
                            : ""}
                        </div>
                        <div className="text-right mr-2">期限終了</div>
                        <div className="flex flex-col gap-1">
                          {referMode.entry.value.validUpto &&
                          referMode.entry.value.validUpto !== "0000-00-00" ? (
                            <div className="flex items-center gap-2">
                              <EditableDate
                                variant="sm"
                                date={DateWrapper.from(
                                  referMode.entry.value.validUpto
                                )}
                                onChange={(d) =>
                                  void updateReferEntryValidUpto(d)
                                }
                              />
                              <AppLink
                                className="text-sm"
                                onClick={() =>
                                  void updateReferEntryValidUpto(null)
                                }
                              >
                                クリア
                              </AppLink>
                            </div>
                          ) : (
                            <div className="flex items-center gap-2">
                              <div>（なし）</div>
                              <Popover
                                open={referValidUptoPickerOpen}
                                onOpenChange={(o) =>
                                  setReferValidUptoPickerOpen(o)
                                }
                              >
                                <PopoverTrigger
                                  render={
                                    <button
                                      type="button"
                                      className="text-sm text-[#007bff] cursor-pointer hover:underline"
                                    >
                                      設定
                                    </button>
                                  }
                                />
                                <PopoverContent
                                  align="start"
                                  className="w-auto p-2 border border-gray-400 rounded-md"
                                >
                                  <DatePickerPanel
                                    anchor={DateWrapper.today()}
                                    onEnter={(d) => {
                                      setReferValidUptoPickerOpen(false);
                                      void updateReferEntryValidUpto(d);
                                    }}
                                    onCancel={() =>
                                      setReferValidUptoPickerOpen(false)
                                    }
                                  />
                                </PopoverContent>
                              </Popover>
                            </div>
                          )}
                          {referValidUptoWarnings.length > 0 && (
                            <div className="text-[#e53e3e] text-sm">
                              {referValidUptoWarnings.map((w, i) => (
                                <div key={i}>{w}</div>
                              ))}
                            </div>
                          )}
                        </div>
                      </div>
                    ) : (
                      <HokenDisplay hoken={referMode.entry.value} />
                    )}
                    <div className="mt-1 text-sm">
                      使用回数：{referMode.entry.usageCount}
                    </div>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <AppLink
                      className="text-sm"
                      onClick={() => setReferMode({ kind: "list" })}
                    >
                      リストへ
                    </AppLink>
                    {referMode.entry.kind === "kouhi" && (
                      <AppButton
                        size="xs"
                        onClick={() => {
                          if (referMode.kind === "detail") {
                            handleReferPaste(referMode.entry);
                          }
                        }}
                      >
                        この値を使用
                      </AppButton>
                    )}
                    {!init && referMode.entry.kind === "kouhi" && (
                      <AppButton
                        size="xs"
                        disabled={
                          !referMode.entry.value.validUpto ||
                          referMode.entry.value.validUpto === "0000-00-00"
                        }
                        onClick={() => {
                          if (referMode.kind === "detail") {
                            handleHokenRenew(referMode.entry);
                          }
                        }}
                      >
                        保険更新
                      </AppButton>
                    )}
                  </div>
                </div>
              )}
            </div>
          )}
          <div className="flex flex-col gap-2 w-[18.25rem] shrink-0">
            {errors.length > 0 && (
              <div className="text-[#e53e3e]">
                {errors.map((e, i) => (
                  <div key={i}>{e}</div>
                ))}
              </div>
            )}
            <div>
              ({patient.patientId}) {patient.lastName} {patient.firstName}
            </div>
            <div className="grid grid-cols-[auto_1fr] gap-2 items-center">
              <div className="text-right">負担者番号</div>
              <AppInput
                size="sm"
                className="w-[10em]"
                value={futansha}
                onChange={(e) => setFutansha(e.target.value)}
              />
              <div className="text-right">受給者番号</div>
              <AppInput
                size="sm"
                className="w-[10em]"
                value={jukyuusha}
                onChange={(e) => setJukyuusha(e.target.value)}
              />
              <div className="text-right">期限開始</div>
              <EditableDate variant="sm" date={validFrom} onChange={setValidFrom} />
              <div className="text-right">期限終了</div>
              {validUpto ? (
                <div className="flex items-center gap-2">
                  <EditableDate variant="sm" date={validUpto} onChange={setValidUpto} />
                  <AppLink className="text-sm" onClick={() => setValidUpto(null)}>
                    クリア
                  </AppLink>
                </div>
              ) : (
                <div className="flex items-center gap-2">
                  <div>（なし）</div>
                  <AppLink
                    className="text-sm"
                    onClick={() =>
                      setValidUpto(validFrom.incYear(1).incDay(-1))
                    }
                  >
                    設定
                  </AppLink>
                </div>
              )}
            </div>
          </div>
        </div>
        {/*
         * Render sub-dialogs as React children of this dialog (not siblings) so
         * Base UI establishes parent/child nesting via DialogRootContext. That
         * keeps this (non-modal) dialog from closing via closeOnFocusOut /
         * outside-press when the sub-dialog opens and steals focus.
         */}
        {conflictDiffs && (
          <ConflictDialog
            isOpen={true}
            diffs={conflictDiffs}
            onAcceptExternal={() => void handleAcceptExternal()}
            onForceOverwrite={() => void handleForceOverwrite()}
            onCancel={handleConflictCancel}
          />
        )}
      </AppDialog>
  );
}
