"use client";

import DatePickerPanel from "@/components/date-picker/DatePicker";
import { useEffect, useRef, useState } from "react";
import {
  batchCountHokenUsage,
  enterShahokokuho,
  getShahokokuho,
  listAllHoken,
  shahokokuhoUsage,
  updateShahokokuho,
} from "@/lib/api";
import type { Shahokokuho } from "@/lib/models/shahokokuho";
import type { Koukikourei } from "@/lib/models/koukikourei";
import type { Kouhi } from "@/lib/models/kouhi";
import EditableDate from "@/components/EditableDate";
import { DateWrapper } from "@/lib/date-wrapper";
import OnshiKakuninDialog from "./OnshiKakuninDialog";
import {
  usePatientDialogDispatch,
  usePatientDialogState,
} from "./PatientDialogContext";
import HokenDisplay from "./HokenDisplay";
import { ShahokokuhoWrapper, shahokokuhoName } from "@/lib/wrappers/shahokokuho-wrapper";
import { KoukikoureiWrapper } from "@/lib/wrappers/koukikourei-wrapper";
import { KouhiWrapper } from "@/lib/wrappers/kouhi-wrapper";
import ConflictDialog from "./ConflictDialog";
import { checkConflict, type FieldDiff, type FieldSpec } from "./conflict";
import AppDialog from "@/components/ui-app/AppDialog";
import AppButton from "@/components/ui-app/AppButton";
import AppInput from "@/components/ui-app/AppInput";
import AppLink from "@/components/ui-app/AppLink";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";

// TODO: remove conflict check after migrating updateShahokokuho to server-side
// version compare-and-swap (option 1 in the design discussion).
const SHAHOKOKUHO_CONFLICT_FIELDS: FieldSpec<Shahokokuho>[] = [
  { key: "hokenshaBangou", label: "保険者番号" },
  { key: "hihokenshaKigou", label: "被保険者記号" },
  { key: "hihokenshaBangou", label: "被保険者番号" },
  { key: "edaban", label: "枝番" },
  { key: "honninStore", label: "本人・家族" },
  { key: "validFrom", label: "期限開始" },
  { key: "validUpto", label: "期限終了" },
  { key: "koureiStore", label: "高齢" },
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

function spanOverlaps(
  aFrom: string,
  aUpto: string,
  bFrom: string,
  bUpto: string
): boolean {
  const aTo = aUpto === "0000-00-00" ? "9999-12-31" : aUpto;
  const bTo = bUpto === "0000-00-00" ? "9999-12-31" : bUpto;
  return aFrom <= bTo && bFrom <= aTo;
}

interface ShahokokuhoFormDialogProps {
  isOpen: boolean;
  init?: Shahokokuho;
  onClose: () => void;
}

export default function ShahokokuhoFormDialog({
  isOpen,
  init,
  onClose,
}: ShahokokuhoFormDialogProps) {
  const { patient } = usePatientDialogState();
  const dispatch = usePatientDialogDispatch();
  const [hokenshaBangou, setHokenshaBangou] = useState(
    init?.hokenshaBangou.toString() ?? ""
  );
  const [hihokenshaKigou, setHihokenshaKigou] = useState(
    init?.hihokenshaKigou ?? ""
  );
  const [hihokenshaBangou, setHihokenshaBangou] = useState(
    init?.hihokenshaBangou ?? ""
  );
  const [edaban, setEdaban] = useState(init?.edaban ?? "");
  const [honninStore, setHonninStore] = useState(init?.honninStore ?? 0);
  const [validFrom, setValidFrom] = useState<DateWrapper>(
    init?.validFrom ? DateWrapper.from(init.validFrom) : DateWrapper.today()
  );
  const [validUpto, setValidUpto] = useState<DateWrapper | null>(
    init?.validUpto && init.validUpto !== "0000-00-00"
      ? DateWrapper.from(init.validUpto)
      : null
  );
  const [koureiStore, setKoureiStore] = useState(init?.koureiStore ?? 0);
  const [errors, setErrors] = useState<string[]>([]);
  const [onshiHoken, setOnshiHoken] = useState<Shahokokuho | null>(null);
  const [referOpen, setReferOpen] = useState(false);
  const [referEntries, setReferEntries] = useState<ReferEntry[] | null>(null);
  const [referMode, setReferMode] = useState<ReferMode>({ kind: "list" });
  const [referValidUptoPickerOpen, setReferValidUptoPickerOpen] =
    useState(false);
  const [referValidUptoWarnings, setReferValidUptoWarnings] = useState<
    string[]
  >([]);
  // Snapshot of init as it was when the dialog opened. Used to detect external
  // updates at save time.
  const snapshotRef = useRef<Shahokokuho | null>(null);
  const [conflictDiffs, setConflictDiffs] = useState<FieldDiff[] | null>(null);
  const [pendingEdit, setPendingEdit] = useState<Shahokokuho | null>(null);

  useEffect(() => {
    if (isOpen) {
      snapshotRef.current = init ?? null;
      setConflictDiffs(null);
      setPendingEdit(null);
    }
  }, [isOpen, init]);

  function buildShahokokuho(): Shahokokuho | null {
    const errs: string[] = [];
    const bangou = parseInt(hokenshaBangou);
    if (isNaN(bangou)) errs.push("保険者番号が数字でありません。");
    if (!hihokenshaBangou.trim()) errs.push("被保険者番号が入力されていません。");
    if (errs.length > 0) {
      setErrors(errs);
      return null;
    }
    setErrors([]);
    return {
      shahokokuhoId: init?.shahokokuhoId ?? 0,
      patientId: patient.patientId,
      hokenshaBangou: bangou,
      hihokenshaKigou,
      hihokenshaBangou,
      honninStore,
      validFrom: validFrom.asSqlDate(),
      validUpto: validUpto ? validUpto.asSqlDate() : "0000-00-00",
      koureiStore,
      edaban,
    };
  }

  async function doSave(data: Shahokokuho) {
    let saved: Shahokokuho;
    if (init) {
      await updateShahokokuho(data);
      saved = data;
    } else {
      saved = await enterShahokokuho(data);
    }
    await dispatch({ type: "update-shahokokuho", shahokokuho: saved });
    onClose();
  }

  async function handleSave() {
    const data = buildShahokokuho();
    if (!data) return;
    try {
      const snapshot = snapshotRef.current;
      if (init && snapshot) {
        const current = await getShahokokuho(init.shahokokuhoId);
        const diffs = checkConflict(
          snapshot,
          current,
          data,
          SHAHOKOKUHO_CONFLICT_FIELDS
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
      const updated = await getShahokokuho(init.shahokokuhoId);
      await dispatch({ type: "update-shahokokuho", shahokokuho: updated });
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

  function handleOnshiKakunin() {
    const data = buildShahokokuho();
    if (!data) return;
    setOnshiHoken(data);
  }

  function getOnshiConfirmDate(hoken: Shahokokuho): string {
    if (hoken.validUpto && hoken.validUpto !== "0000-00-00") {
      return hoken.validUpto;
    }
    return DateWrapper.today().asSqlDate();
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
      // Order: 後期高齢 → 社保国保 → 公費 (matches HokenHistoryDialog).
      const entries: ReferEntry[] = [];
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
      kouhiList.forEach((h) =>
        entries.push({
          kind: "kouhi",
          value: h,
          rep: KouhiWrapper.fromModel(h).rep(),
          usageCount: kouhiCounts[h.kouhiId] ?? 0,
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

  async function updateReferEntryValidUpto(newDate: DateWrapper | null) {
    if (referMode.kind !== "detail") return;
    const oldEntry = referMode.entry;
    if (oldEntry.kind !== "shahokokuho") return;
    setReferValidUptoWarnings([]);
    const updated: Shahokokuho = {
      ...oldEntry.value,
      validUpto: newDate ? newDate.asSqlDate() : "0000-00-00",
    };

    const warnings: string[] = [];

    // Check 1: no overlap with other shahokokuho/koukikourei
    if (referEntries) {
      for (const e of referEntries) {
        if (e === oldEntry) continue;
        if (e.kind !== "shahokokuho" && e.kind !== "koukikourei") continue;
        const other = e.value;
        if (
          spanOverlaps(
            updated.validFrom,
            updated.validUpto,
            other.validFrom,
            other.validUpto
          )
        ) {
          warnings.push(`他の保険と期間が重なります：${e.rep}`);
        }
      }
    }

    // Check 2: all usage of this shahokokuho stays within the new term
    try {
      const visits = await shahokokuhoUsage(oldEntry.value.shahokokuhoId);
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
      await updateShahokokuho(updated);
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
    await dispatch({ type: "update-shahokokuho", shahokokuho: updated });
  }

  function handleReferPaste(entry: ReferEntry) {
    if (entry.kind !== "shahokokuho") return;
    const h = entry.value;
    setHokenshaBangou(h.hokenshaBangou.toString());
    setHihokenshaKigou(h.hihokenshaKigou);
    setHihokenshaBangou(h.hihokenshaBangou);
    setEdaban(h.edaban);
    setHonninStore(h.honninStore);
    setKoureiStore(h.koureiStore);
    setErrors([]);
  }

  // 「保険更新」: paste the selected shahokokuho into the form, but set
  // validFrom to the day after the selected hoken's validUpto and clear
  // validUpto. Used to renew an expired/expiring shahokokuho.
  function handleHokenRenew(entry: ReferEntry) {
    if (entry.kind !== "shahokokuho") return;
    const h = entry.value;
    if (!h.validUpto || h.validUpto === "0000-00-00") return;
    handleReferPaste(entry);
    setValidFrom(DateWrapper.fromSqlDate(h.validUpto).incDay(1));
    setValidUpto(null);
  }

  return (
      <AppDialog
        open={isOpen}
        onClose={onClose}
        title={init ? "社保国保編集" : "新規社保国保"}
        className={`max-w-none text-lg leading-[1.4] ${referOpen ? "w-[720px]" : "w-[380px]"}`}
        footer={
          <div className="flex flex-col items-end gap-2">
            <div className="flex items-center gap-3">
              <AppLink onClick={() => void handleReferToggle()}>別保険参照</AppLink>
              <AppLink onClick={handleOnshiKakunin}>資格確認</AppLink>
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
        <div className="flex gap-4 items-start">
          {referOpen && (
            <div className="w-80 max-h-[500px] overflow-y-auto border border-gray-200 rounded-md p-2">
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
                    {referMode.entry.kind === "shahokokuho" ? (
                      <div className="grid grid-cols-[auto_1fr] gap-1 items-center leading-[1.4]">
                        <div className="text-right mr-2">種類</div>
                        <div>
                          {shahokokuhoName(referMode.entry.value.hokenshaBangou)}
                        </div>
                        <div className="text-right mr-2">保険者番号</div>
                        <div>{referMode.entry.value.hokenshaBangou}</div>
                        <div className="text-right mr-2">記号・番号</div>
                        <div>
                          {referMode.entry.value.hihokenshaKigou}・
                          {referMode.entry.value.hihokenshaBangou}
                        </div>
                        {referMode.entry.value.edaban && (
                          <>
                            <div className="text-right mr-2">枝番</div>
                            <div>{referMode.entry.value.edaban}</div>
                          </>
                        )}
                        <div className="text-right mr-2">本人・家族</div>
                        <div>
                          {referMode.entry.value.honninStore === 1
                            ? "本人"
                            : "家族"}
                        </div>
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
                        {referMode.entry.value.koureiStore > 0 && (
                          <>
                            <div className="text-right mr-2">高齢</div>
                            <div>{referMode.entry.value.koureiStore}割</div>
                          </>
                        )}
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
                    {referMode.entry.kind === "shahokokuho" && (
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
                    {!init && referMode.entry.kind === "shahokokuho" && (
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
          <div className="flex flex-col gap-2 w-[340px] shrink-0">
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
              <div className="text-right">保険者番号</div>
              <AppInput
                size="sm"
                className="w-[8em]"
                value={hokenshaBangou}
                onChange={(e) => setHokenshaBangou(e.target.value)}
              />
              <div className="text-right">記号・番号</div>
              <div className="flex items-center gap-1">
                <AppInput
                  size="sm"
                  className="w-[6em]"
                  value={hihokenshaKigou}
                  onChange={(e) => setHihokenshaKigou(e.target.value)}
                />
                <span>・</span>
                <AppInput
                  size="sm"
                  className="w-[6em]"
                  value={hihokenshaBangou}
                  onChange={(e) => setHihokenshaBangou(e.target.value)}
                />
              </div>
              <div className="text-right">枝番</div>
              <AppInput
                size="sm"
                className="w-[4em]"
                value={edaban}
                onChange={(e) => setEdaban(e.target.value)}
              />
              <div className="text-right">本人・家族</div>
              <div className="flex items-center gap-4">
                <label>
                  <input
                    type="radio"
                    checked={honninStore === 1}
                    onChange={() => setHonninStore(1)}
                  />{" "}
                  本人
                </label>
                <label>
                  <input
                    type="radio"
                    checked={honninStore === 0}
                    onChange={() => setHonninStore(0)}
                  />{" "}
                  家族
                </label>
              </div>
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
              <div className="text-right">高齢</div>
              <div className="flex items-center gap-3">
                <label>
                  <input
                    type="radio"
                    checked={koureiStore === 0}
                    onChange={() => setKoureiStore(0)}
                  />{" "}
                  なし
                </label>
                {[1, 2, 3].map((w) => (
                  <label key={w}>
                    <input
                      type="radio"
                      checked={koureiStore === w}
                      onChange={() => setKoureiStore(w)}
                    />{" "}
                    {w}割
                  </label>
                ))}
              </div>
            </div>
          </div>
        </div>
        {/*
         * Render sub-dialogs as React children of this dialog (not siblings) so
         * Base UI establishes parent/child nesting via DialogRootContext. That
         * keeps this (non-modal) dialog from closing via closeOnFocusOut /
         * outside-press when the sub-dialog opens and steals focus.
         */}
        {onshiHoken && (
          <OnshiKakuninDialog
            isOpen={true}
            hoken={onshiHoken}
            confirmDate={getOnshiConfirmDate(onshiHoken)}
            onClose={() => setOnshiHoken(null)}
          />
        )}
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
