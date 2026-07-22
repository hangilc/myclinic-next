import { useState } from "react";
import { getConfig, getIyakuhinMaster, listIyakuhinMasterByIppanmeicode } from "@/lib/api";
import type { DrugPrefab } from "@/lib/drug-prefab";
import type { IyakuhinMaster } from "@/lib/models/iyakuhin-master";
import { drugDisp, daysTimesDisp } from "@/lib/denshi-shohou/disp/disp-util";
import { prefabToRP剤情報 } from "@/lib/drug-prefab";
import { setByPrefab, validate } from "./edit-drug-store";
import useDenshiEditorStore from "../denshi-editor-store";
import { cn } from "@/lib/utils";
import AppLink from "@/components/ui-app/AppLink";

export default function TagBrowser() {
  const [tags, setTags] = useState<string[] | null>(null);
  const [prefabs, setPrefabs] = useState<DrugPrefab[] | null>(null);
  const [allPrefabs, setAllPrefabs] = useState<DrugPrefab[]>([]);
  const [selectedTag, setSelectedTag] = useState<string | null>(null);

  async function handleTagClick() {
    if (tags !== null) {
      setTags(null);
      setPrefabs(null);
      setSelectedTag(null);
      return;
    }
    const data = (await getConfig("drug-prefab-list")) as DrugPrefab[] | null;
    const list = data ?? [];
    setAllPrefabs(list);
    const tagSet = new Set<string>();
    for (const p of list) {
      for (const t of p.tag) tagSet.add(t);
    }
    const sorted = [...tagSet].sort((a, b) => a.localeCompare(b, "ja"));
    setTags(sorted);
    setPrefabs(null);
    setSelectedTag(null);
  }

  function handleTagSelect(tag: string) {
    setSelectedTag(tag);
    setPrefabs(allPrefabs.filter((p) => p.tag.includes(tag)));
  }

  async function handlePrefabSelect(prefab: DrugPrefab) {
    const drugRec = prefab.presc.薬品情報グループ[0].薬品レコード;
    const at = useDenshiEditorStore.getState().at;
    try {
      let master: IyakuhinMaster | undefined;
      if (drugRec.薬品コード種別 === "一般名コード") {
        const masters = await listIyakuhinMasterByIppanmeicode(drugRec.薬品コード, at);
        master = masters[0];
      } else {
        master = await getIyakuhinMaster(parseInt(drugRec.薬品コード), at);
      }
      if (master) {
        setByPrefab(prefab, master);
        await validate();
      }
    } catch {
      // skip
    }
  }

  return (
    <>
      <AppLink className="text-sm font-normal" onClick={handleTagClick}>
        タグ
      </AppLink>
      {tags !== null && (
        <div className="mt-1.5 p-1.5 border border-gray-200 rounded-md">
          <div className="flex flex-wrap gap-2">
            {tags.length === 0 ? (
              <div className="text-sm text-gray-500">タグなし</div>
            ) : (
              tags.map((tag) => (
                <AppLink
                  key={tag}
                  className={cn(
                    "text-sm px-1 rounded-sm",
                    selectedTag === tag ? "font-bold bg-gray-200" : "font-normal"
                  )}
                  onClick={() => handleTagSelect(tag)}
                >
                  {tag}
                </AppLink>
              ))
            )}
          </div>
        </div>
      )}
      {prefabs !== null && (
        <div className="mt-1.5 p-1.5 border border-gray-200 rounded-md max-h-[10em] overflow-y-auto">
          {prefabs.map((prefab) => (
            <div
              key={prefab.id}
              className="text-sm cursor-pointer hover:bg-gray-100 px-1 py-0.5"
              onClick={() => handlePrefabSelect(prefab)}
            >
              ●{drugDisp(prefab.presc.薬品情報グループ[0])}{" "}
              <span className="text-gray-500">
                {(() => {
                  const g = prefabToRP剤情報(prefab);
                  const usage = g.用法レコード.用法名称;
                  const dt = daysTimesDisp(g);
                  return dt ? `${usage} ${dt}` : usage;
                })()}
              </span>
            </div>
          ))}
        </div>
      )}
    </>
  );
}
