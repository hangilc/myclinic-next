"use client";

import { useEffect, useState } from "react";
import type { PrescInfoData } from "@/lib/denshi-shohou/presc-info";
import Commands from "./Commands";
import SubCommands from "./SubCommands";
import PrescAux from "./PrescAux";
import CurrentPresc from "./current/CurrentPresc";
import EditDrugPane from "./edit-drug/EditDrugPane";
import BatchPane from "./batch/BatchPane";
import PrevSearchPane from "./search/PrevSearchPane";
import EditValidUptoPane from "./EditValidUptoPane";
import EditBikouPane from "./EditBikouPane";
import EditClinicalInfoPane from "./EditClinicalInfoPane";
import EditExamInfoPane from "./EditExamInfoPane";
import GroupReorderPane from "./GroupReorderPane";
import DrugReorderPane from "./DrugReorderPane";
import DrugNameConvPane from "./DrugNameConvPane";
import DrugUsageConvPane from "./DrugUsageConvPane";
import DrugPrefabPane from "./DrugPrefabPane";
import {
  useEditDrugStore,
  init as editDrugInit,
  initNew as editDrugInitNew,
  buildResult as editDrugBuildResult,
} from "./edit-drug/edit-drug-store";
import {
  useDenshiEditorStore,
  setWorkarea,
  addGroup,
  updateGroup,
  setGroups,
  appendGroups,
  resolveGroupsByConvMap,
  setValidUpto,
  setBikou,
  setClinicalInfo,
  setExamInfo,
  setDrugsInGroup,
  addIppouka,
} from "./denshi-editor-store";
import { validateGroups, validate備考必須 } from "./edit-drug/store-lib/errors";
import AppDialog from "@/components/ui-app/AppDialog";
import AppButton from "@/components/ui-app/AppButton";

interface DenshiEditorDialogProps {
  patientId: number;
  // validate?: (data: PrescInfoData, at: string) => void | Promise<void>;
  onEnter: (data: PrescInfoData) => void;
  onCancel: () => void;
}

export default function DenshiEditorDialog({
  patientId,
  // validate,
  onEnter,
  onCancel,
}: DenshiEditorDialogProps) {
  const title = useDenshiEditorStore((s) => s.title);
  const data = useDenshiEditorStore((s) => s.data);
  const at = useDenshiEditorStore((s) => s.at);
  const errors = useDenshiEditorStore((s) => s.errors);
  const workarea = useDenshiEditorStore((s) => s.workarea);

  const editDrugGroupIndex = useEditDrugStore((s) => s.groupIndex);
  const editDrugDrugIndex = useEditDrugStore((s) => s.drugIndex);
  const [showSubCommands, setShowSubCommands] = useState(false);
  const [showKasanInfo, setShowKasanInfo] = useState(false);
  const [bikouAddNew, setBikouAddNew] = useState(false);
  const [bikouFocusIndex, setBikouFocusIndex] = useState<number | undefined>(
    undefined,
  );
  const [clinicalInfoAddNew, setClinicalInfoAddNew] = useState(false);
  const [clinicalInfoFocusIndex, setClinicalInfoFocusIndex] = useState<
    number | undefined
  >(undefined);
  const [examInfoAddNew, setExamInfoAddNew] = useState(false);
  const [drugReorderGroupIndex, setDrugReorderGroupIndex] = useState(-1);
  const [enterError, setEnterError] = useState<string | null>(null);

  useEffect(() => {
    setShowSubCommands(false);
  }, [workarea]);

  useEffect(() => {
    if (data.RP剤情報グループ.length === 0) {
      void editDrugInitNew();
      setWorkarea("edit-drug");
    }
    // mount-only: open new-drug input automatically for empty prescriptions
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function handleValidUpto() {
    setWorkarea("valid-upto");
  }

  function handleEditBikou(addNew?: boolean) {
    setBikouAddNew(!!addNew);
    setBikouFocusIndex(undefined);
    setWorkarea("edit-bikou");
  }

  function handleBikouSelect(index?: number) {
    setBikouAddNew(false);
    setBikouFocusIndex(index);
    setWorkarea("edit-bikou");
  }

  function handleEditClinicalInfo(addNew?: boolean) {
    setClinicalInfoAddNew(!!addNew);
    setClinicalInfoFocusIndex(undefined);
    setWorkarea("edit-clinical-info");
  }

  function handleClinicalInfoSelect(index?: number) {
    setClinicalInfoAddNew(false);
    setClinicalInfoFocusIndex(index);
    setWorkarea("edit-clinical-info");
  }

  function handleDrugPrefab() {
    setWorkarea("drug-prefab");
  }

  function handleDrugUsageConv() {
    setWorkarea("drug-usage-conv");
  }

  function handleDrugNameConv() {
    setWorkarea("drug-name-conv");
  }

  function handleDrugReorder(groupIndex: number) {
    setDrugReorderGroupIndex(groupIndex);
    setWorkarea("drug-reorder");
  }

  function handleGroupReorder() {
    setWorkarea("group-reorder");
  }

  function handleEditExamInfo(addNew?: boolean) {
    setExamInfoAddNew(!!addNew);
    setWorkarea("edit-exam-info");
  }

  function handleAdd() {
    editDrugInitNew();
    setWorkarea("edit-drug");
  }

  async function handleEnter() {
    try {
      // if (validate) await validate(data, at);
      const errs = await validateGroups(data.RP剤情報グループ, at);
      errs.push(...validate備考必須(data));
      if( errs.length > 0 ){
        setEnterError(errs.join(""));
        return;
      }
      onEnter(data);
    } catch (ex: any) {
      setEnterError(ex.message ?? String(ex));
    }
  }

  function handleDrugSelect(groupIndex: number, drugIndex: number) {
    const group = data.RP剤情報グループ[groupIndex];
    editDrugInit(group, groupIndex, drugIndex);
    setWorkarea("edit-drug");
  }

  function handleAddDrug(groupIndex: number) {
    const group = data.RP剤情報グループ[groupIndex];
    editDrugInit(group, groupIndex, -1);
    setWorkarea("edit-drug");
  }

  return (
    <>
      <AppDialog
        open={true}
        onClose={onCancel}
        dismissible={false}
        title={title}
        className="w-200 max-w-200 h-[85vh] max-h-[85vh]"
        bodyClassName="flex-1 min-h-0 overflow-hidden p-0"
      >
        <div className="grid grid-cols-2 gap-2.5 p-2 h-full">
          {/* Left column: commands + current prescription */}
          <div className="overflow-y-auto">
            <div>
              <Commands
                onAdd={handleAdd}
                onEnter={handleEnter}
                onBatch={() => setWorkarea("batch")}
                onSearch={() => setWorkarea("search")}
                onCancel={onCancel}
                showSubCommands={showSubCommands}
                onToggleSubCommands={() => setShowSubCommands((s) => !s)}
              />
            </div>
            {showSubCommands && (
              <SubCommands
                data={data}
                onValidUpto={handleValidUpto}
                onAddBikou={() => handleEditBikou(true)}
                onAddClinicalInfo={() => handleEditClinicalInfo(true)}
                onAddExamInfo={() => handleEditExamInfo(true)}
                onReorder={handleGroupReorder}
                onDrugNameConv={handleDrugNameConv}
                onDrugUsageConv={handleDrugUsageConv}
                onDrugPrefab={handleDrugPrefab}
                onAddIppouka={() => {
                  addIppouka();
                  setShowSubCommands(false);
                }}
                onKasanInfo={() => {
                  setShowKasanInfo((s) => !s);
                  setShowSubCommands(false);
                }}
              />
            )}
            {errors.length > 0 && (
              <div className="mt-2.5 p-2.5 bg-[#fed7d7] text-[#822727] rounded-md">
                {errors.map((err, i) => (
                  <div key={i}>
                    {typeof err === "string" ? err : err.message}
                  </div>
                ))}
              </div>
            )}
            <div className="mt-2.5">
              <CurrentPresc
                data={data}
                at={at}
                showKasanInfo={showKasanInfo}
                onDrugSelect={handleDrugSelect}
                onUsageAndTimesSelect={() => {}}
                onGroupSelect={() => {}}
                onAddDrug={handleAddDrug}
                onDrugReorder={handleDrugReorder}
              />
            </div>
            <PrescAux
              data={data}
              onValidUptoClick={handleValidUpto}
              onBikouClick={handleBikouSelect}
              onClinicalInfoClick={handleClinicalInfoSelect}
              onExamInfoClick={handleEditExamInfo}
            />
          </div>
          {/* Right column: workarea */}
          <div className="overflow-y-auto">
            {workarea === "drug-prefab" && (
              <DrugPrefabPane onClose={() => setWorkarea(null)} />
            )}
            {workarea === "drug-usage-conv" && (
              <DrugUsageConvPane onClose={() => setWorkarea(null)} />
            )}
            {workarea === "drug-name-conv" && (
              <DrugNameConvPane onClose={() => setWorkarea(null)} />
            )}
            {workarea === "drug-reorder" && drugReorderGroupIndex >= 0 && (
              <DrugReorderPane
                drugs={
                  data.RP剤情報グループ[drugReorderGroupIndex]
                    .薬品情報グループ
                }
                onEnter={(drugs) => {
                  setDrugsInGroup(drugReorderGroupIndex, drugs);
                  setWorkarea(null);
                }}
                onCancel={() => setWorkarea(null)}
              />
            )}
            {workarea === "group-reorder" && (
              <GroupReorderPane
                groups={data.RP剤情報グループ}
                onEnter={(groups) => {
                  setGroups(groups);
                  setWorkarea(null);
                }}
                onCancel={() => setWorkarea(null)}
              />
            )}
            {workarea === "edit-exam-info" && (
              <EditExamInfoPane
                initialInfo={data.提供情報レコード?.検査値データ等レコード}
                addNew={examInfoAddNew}
                onUpdate={(value) => setExamInfo(value)}
                onClose={() => setWorkarea(null)}
              />
            )}
            {workarea === "edit-clinical-info" && (
              <EditClinicalInfoPane
                initialInfo={data.提供情報レコード?.提供診療情報レコード}
                addNew={clinicalInfoAddNew}
                focusIndex={clinicalInfoFocusIndex}
                onUpdate={(value) => setClinicalInfo(value)}
                onClose={() => setWorkarea(null)}
              />
            )}
            {workarea === "edit-bikou" && (
              <EditBikouPane
                initialBikou={data.備考レコード}
                addNew={bikouAddNew}
                focusIndex={bikouFocusIndex}
                onUpdate={(value) => setBikou(value)}
                onClose={() => setWorkarea(null)}
              />
            )}
            {workarea === "valid-upto" && (
              <EditValidUptoPane
                initialValue={data.使用期限年月日}
                onEnter={(value) => {
                  setValidUpto(value);
                  setWorkarea(null);
                }}
                onCancel={() => setWorkarea(null)}
              />
            )}
            {workarea === "search" && (
              <PrevSearchPane
                patientId={patientId}
                onSelect={async (groups) => {
                  // await resolveGroupsByConvMap(groups, at);
                  appendGroups(groups);
                }}
                onClose={() => setWorkarea(null)}
              />
            )}
            {workarea === "batch" && (
              <BatchPane
                groups={data.RP剤情報グループ}
                onEnter={(groups) => {
                  setGroups(groups);
                  setWorkarea(null);
                }}
                onCancel={() => setWorkarea(null)}
              />
            )}
            {workarea === "edit-drug" && (
              <EditDrugPane
                onCancel={() => setWorkarea(null)}
                onEnter={() => {
                  const wasEditingExisting = editDrugDrugIndex >= 0;
                  const g = editDrugBuildResult();
                  if (editDrugGroupIndex < 0) {
                    addGroup(g);
                  } else {
                    updateGroup(editDrugGroupIndex, g);
                  }
                  if (wasEditingExisting) {
                    setWorkarea(null);
                  } else {
                    editDrugInitNew();
                  }
                }}
              />
            )}
          </div>
        </div>
      </AppDialog>
      <AppDialog
        open={enterError !== null}
        onClose={() => setEnterError(null)}
        dismissible={false}
        title="エラー"
        footer={
          <>
            <AppButton
              size="xs"
              onClick={() => {
                setEnterError(null);
                onEnter(data);
              }}
            >
              無視して入力
            </AppButton>
            <AppButton
              size="xs"
              variant="primary"
              onClick={() => setEnterError(null)}
            >
              閉じる
            </AppButton>
          </>
        }
      >
        <div className="whitespace-pre-wrap text-[#c53030]">
          {enterError}
        </div>
      </AppDialog>
    </>
  );
}
