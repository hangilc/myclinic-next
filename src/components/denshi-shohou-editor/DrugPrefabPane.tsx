"use client";

import { useEffect, useState } from "react";
import { CircleCheck, CircleX, Eraser, Trash2 } from "lucide-react";
import { getConfig, setConfig } from "@/lib/api";
import {
  type DrugPrefab,
  emptyDrugPrefab,
  searchDrugPrefab,
  prefabToRP剤情報,
  convertRP剤情報ToPrescOfPrefab,
} from "@/lib/drug-prefab";
import { drugDisp, daysTimesDisp } from "@/lib/denshi-shohou/disp/disp-util";
import EditDrugForm from "./edit-drug/EditDrugForm";
import EditDrugCommands from "./edit-drug/EditDrugCommands";
import {
  init as editDrugInit,
  buildResult as editDrugBuildResult,
} from "./edit-drug/edit-drug-store";
import AppButton from "@/components/ui-app/AppButton";
import AppInput from "@/components/ui-app/AppInput";
import AppLink from "@/components/ui-app/AppLink";
import AppTextarea from "@/components/ui-app/AppTextarea";

interface DrugPrefabPaneProps {
  onClose: () => void;
}

export default function DrugPrefabPane({ onClose }: DrugPrefabPaneProps) {
  const [list, setList] = useState<DrugPrefab[]>([]);
  const [displayed, setDisplayed] = useState<DrugPrefab[]>([]);
  const [searchText, setSearchText] = useState("");
  const [editingPrefab, setEditingPrefab] = useState<DrugPrefab | null>(null);
  const [isEditing, setIsEditing] = useState(false);
  const [isNew, setIsNew] = useState(false);

  // Meta fields
  const [aliases, setAliases] = useState<string[]>([]);
  const [editingAliasIndex, setEditingAliasIndex] = useState<number | null>(null);
  const [aliasInput, setAliasInput] = useState("");
  const [tags, setTags] = useState("");
  const [comment, setComment] = useState("");

  useEffect(() => {
    loadList();
  }, []);

  function sortByDrugName(items: DrugPrefab[]): DrugPrefab[] {
    return [...items].sort((a, b) =>
      a.presc.薬品情報グループ[0].薬品レコード.薬品名称.localeCompare(
        b.presc.薬品情報グループ[0].薬品レコード.薬品名称, "ja"
      )
    );
  }

  async function loadList() {
    const data = await getConfig("drug-prefab-list") as DrugPrefab[] | null;
    const l = data ?? [];
    setList(l);
    setDisplayed(sortByDrugName(l));
  }

  function doSearch() {
    const t = searchText.trim();
    if (t === "") {
      setDisplayed(sortByDrugName(list));
    } else {
      setDisplayed(sortByDrugName(searchDrugPrefab(list, t)));
    }
  }

  function doShowAll() {
    setSearchText("");
    setDisplayed(sortByDrugName(list));
  }

  function doSelect(prefab: DrugPrefab) {
    setEditingPrefab(prefab);
    setIsNew(false);
    initMeta(prefab);
    openEditor(prefab);
  }

  function doNew() {
    const prefab = emptyDrugPrefab();
    setEditingPrefab(prefab);
    setIsNew(true);
    initMeta(prefab);
    openEditor(prefab);
  }

  function initMeta(prefab: DrugPrefab) {
    setAliases([...prefab.alias]);
    setTags(prefab.tag.join(" "));
    setComment(prefab.comment);
    setEditingAliasIndex(null);
  }

  function openEditor(prefab: DrugPrefab) {
    const group = prefabToRP剤情報(prefab);
    editDrugInit(group, -1, 0);
    setIsEditing(true);
  }

  async function handleEnter() {
    const group = editDrugBuildResult();
    if (!editingPrefab) return;
    try {
      editingPrefab.presc = convertRP剤情報ToPrescOfPrefab(group);
    } catch {
      alert("薬品グループは１つの薬品のみ対応しています。");
      return;
    }
    editingPrefab.alias = aliases.filter(a => a !== "");
    editingPrefab.tag = tags.split(/[\s,]+/).filter(t => t !== "");
    editingPrefab.comment = comment;

    let newList: DrugPrefab[];
    if (isNew) {
      newList = [...list, editingPrefab];
    } else {
      newList = list.map(p => p.id === editingPrefab.id ? editingPrefab : p);
    }
    setList(newList);
    setDisplayed(sortByDrugName(newList));
    setEditingPrefab(null);
    setIsEditing(false);
    await setConfig("drug-prefab-list", newList);
  }

  function handleCancel() {
    setEditingPrefab(null);
    setIsEditing(false);
  }

  async function handleDelete() {
    if (!editingPrefab) return;
    if (!confirm("この処方例を削除しますか？")) return;
    const newList = list.filter(p => p.id !== editingPrefab.id);
    setList(newList);
    setDisplayed(sortByDrugName(newList));
    setEditingPrefab(null);
    setIsEditing(false);
    await setConfig("drug-prefab-list", newList);
  }

  async function doReload() {
    const data = await getConfig("drug-prefab-list") as DrugPrefab[] | null;
    const l = data ?? [];
    setList(l);
    setDisplayed(sortByDrugName(l));
    setEditingPrefab(null);
    setIsEditing(false);
  }

  // Alias editing
  function startAliasEdit(index: number) {
    setEditingAliasIndex(index);
    setAliasInput(aliases[index]);
  }

  function handleAliasEnter(index: number) {
    const t = aliasInput.trim();
    if (t === "") { alert("別名が空白です。"); return; }
    setAliases(aliases.map((a, i) => i === index ? t : a));
    setEditingAliasIndex(null);
  }

  function handleAliasDelete(index: number) {
    setAliases(aliases.filter((_, i) => i !== index));
    if (editingAliasIndex === index) setEditingAliasIndex(null);
  }

  function handleAliasCancel() {
    if (editingAliasIndex !== null && aliases[editingAliasIndex] === "") {
      setAliases(aliases.filter((_, i) => i !== editingAliasIndex));
    }
    setEditingAliasIndex(null);
  }

  function handleAliasAdd() {
    const newAliases = [...aliases, ""];
    setAliases(newAliases);
    setEditingAliasIndex(newAliases.length - 1);
    setAliasInput("");
  }

  // Prefab display
  function prefabRep(prefab: DrugPrefab): string {
    const drug = prefab.presc.薬品情報グループ[0];
    return drugDisp(drug);
  }

  function prefabUsageRep(prefab: DrugPrefab): string {
    const group = prefabToRP剤情報(prefab);
    const usage = group.用法レコード.用法名称;
    const dt = daysTimesDisp(group);
    return dt ? `${usage} ${dt}` : usage;
  }

  // Render combined editor mode
  if (isEditing && editingPrefab) {
    return (
      <div>
        <div className="font-bold mb-1.5">
          処方例編集
        </div>
        <div className="border-2 border-[#ccc] rounded-[6px] p-2.5 mr-2.5 mb-2.5">
          <EditDrugForm />

          {/* Meta fields */}
          <div className="my-1.5 p-1.5 border border-gray-200 rounded-md">
            {/* Aliases */}
            <div className="mb-1.5">
              <div className="font-bold text-sm mb-1">別名</div>
              {aliases.map((alias, i) => (
                <div key={i} className="my-1">
                  {editingAliasIndex === i ? (
                    <form
                      className="flex items-center gap-1"
                      onSubmit={(e) => { e.preventDefault(); handleAliasEnter(i); }}
                    >
                      <AppInput
                        size="sm" className="flex-1" value={aliasInput}
                        onChange={(e) => setAliasInput(e.target.value)}
                        autoFocus
                      />
                      <AppLink onClick={() => handleAliasEnter(i)}><CircleCheck size={20} /></AppLink>
                      <AppLink onClick={() => setAliasInput("")}><Eraser size={20} /></AppLink>
                      <AppLink onClick={handleAliasCancel}><CircleX size={20} /></AppLink>
                      <AppLink onClick={() => handleAliasDelete(i)}><Trash2 size={20} /></AppLink>
                    </form>
                  ) : (
                    <div className="flex items-center gap-1">
                      <div className="cursor-pointer flex-1" onClick={() => startAliasEdit(i)}>
                        {alias || "（空白）"}
                      </div>
                      <AppLink onClick={() => handleAliasDelete(i)}><Trash2 size={20} /></AppLink>
                    </div>
                  )}
                </div>
              ))}
              <AppLink className="text-sm" onClick={handleAliasAdd}>別名追加</AppLink>
            </div>

            {/* Tags */}
            <div className="mb-1.5">
              <div className="font-bold text-sm mb-1">タグ（スペース区切り）</div>
              <AppInput size="sm" value={tags} onChange={(e) => setTags(e.target.value)} />
            </div>

            {/* Comment */}
            <div>
              <div className="font-bold text-sm mb-1">コメント</div>
              <AppTextarea size="sm" rows={3} value={comment} onChange={(e) => setComment(e.target.value)} />
            </div>
          </div>

          <EditDrugCommands
            onEnter={handleEnter}
            onCancel={handleCancel}
            extraCommands={
              !isNew ? <AppLink onClick={handleDelete}>削除</AppLink> : undefined
            }
          />
        </div>
      </div>
    );
  }

  // Render list mode
  return (
    <div>
      <div className="flex justify-between items-center mb-1.5">
        <div className="font-bold">処方例管理</div>
        <div className="flex gap-1">
          <AppButton size="sm" variant="outline" onClick={onClose}>閉じる</AppButton>
        </div>
      </div>
      <div className="flex flex-wrap gap-1 mb-1.5">
        <AppButton size="xs" onClick={doNew}>新規</AppButton>
        <AppButton size="xs" onClick={doReload}>リロード</AppButton>
      </div>
      <form
        className="flex gap-1 mb-1.5"
        onSubmit={(e) => { e.preventDefault(); doSearch(); }}
      >
        <AppInput
          size="sm"
          value={searchText}
          onChange={(e) => setSearchText(e.target.value)}
        />
        <AppButton size="sm" type="submit">検索</AppButton>
        <AppLink onClick={doShowAll} className="whitespace-nowrap">全例</AppLink>
      </form>
      <div className="max-h-[500px] overflow-y-auto">
        {displayed.map((prefab) => (
          <div
            key={prefab.id}
            className="border border-gray-300 rounded-md p-1.5 mb-1.5 bg-gray-50 cursor-pointer hover:bg-gray-100"
            onClick={() => doSelect(prefab)}
          >
            <div>{prefabRep(prefab)}</div>
            <div className="text-sm text-gray-600">{prefabUsageRep(prefab)}</div>
            {prefab.alias.length > 0 && (
              <div className="text-xs text-gray-500">別名: {prefab.alias.join(", ")}</div>
            )}
            {prefab.tag.length > 0 && (
              <div className="text-xs text-gray-500">タグ: {prefab.tag.join(" ")}</div>
            )}
            {prefab.comment && (
              <div className="text-xs text-gray-500">{prefab.comment}</div>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}
