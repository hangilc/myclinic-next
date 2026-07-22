"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { getConfig, setConfig } from "@/lib/api";
import { fixFullName, parseDrugDiseases, type DrugDisease } from "@/lib/drug-disease";
import { useDiseaseDispatch } from "./disease-state";
import EditDrugDiseaseDialog from "./EditDrugDiseaseDialog";
import AppButton from "@/components/ui-app/AppButton";
import AppInput from "@/components/ui-app/AppInput";
import AppLink from "@/components/ui-app/AppLink";

interface Item {
  id: number;
  data: DrugDisease;
}

let nextId = 1;

export default function Drugs() {
  const dispatch = useDiseaseDispatch();
  const [items, setItems] = useState<Item[]>([]);
  const [filterInput, setFilterInput] = useState("");
  const [filterText, setFilterText] = useState("");
  const filterRef = useRef<HTMLInputElement>(null);
  const [editTarget, setEditTarget] = useState<Item | null>(null);
  const [isNew, setIsNew] = useState(false);

  const load = useCallback(async () => {
    const raw = await getConfig("drug-disease");
    const dds = parseDrugDiseases(raw);
    setItems(dds.map((d) => ({ id: nextId++, data: d })));
  }, []);

  useEffect(() => {
    void load();
    filterRef.current?.focus();
  }, [load]);

  async function save(newItems: Item[]) {
    const dds = newItems.map((e) => e.data);
    await setConfig("drug-disease", dds);
    setItems(newItems);
    await dispatch({ type: "reload-current" });
  }

  async function doDelete(item: Item) {
    if (!confirm("この薬剤病名データを削除していいですか？")) return;
    const newItems = items.filter((e) => e.id !== item.id);
    await save(newItems);
  }

  function doEdit(item: Item) {
    setEditTarget(item);
    setIsNew(false);
  }

  function doNew() {
    setEditTarget({
      id: 0,
      data: { drugName: "", diseaseName: "", fix: undefined },
    });
    setIsNew(true);
  }

  async function handleEditEnter(dd: DrugDisease) {
    if (isNew) {
      const newItems = [...items, { id: nextId++, data: dd }];
      await save(newItems);
    } else if (editTarget) {
      const newItems = items.map((e) =>
        e.id === editTarget.id ? { ...e, data: dd } : e
      );
      await save(newItems);
    }
    setEditTarget(null);
  }

  const filtered = (filterText
    ? items.filter((e) => e.data.drugName.includes(filterText))
    : [...items]
  ).sort((a, b) => a.data.drugName.localeCompare(b.data.drugName));

  return (
    <div>
      <div className="flex items-center mb-1.5">
        <AppButton size="xs" onClick={doNew}>
          薬剤病名新規登録
        </AppButton>
      </div>
      <div className="flex items-center gap-2 mb-1.5">
        <AppInput
          ref={filterRef}
          size="sm"
          className="w-[8em] h-6 text-xs"
          value={filterInput}
          onChange={(e) => setFilterInput(e.target.value)}
          onKeyDown={(e) => { if (e.key === "Enter") setFilterText(filterInput.trim()); }}
        />
        <AppButton size="xs" onClick={() => setFilterText(filterInput.trim())}>
          フィルター
        </AppButton>
      </div>
      <div className="max-h-[300px] overflow-y-auto resize-y">
        {filtered.map((item) => (
          <div key={item.id} className="text-[12px] border-b border-[#eee] py-0.5">
            <div>
              {item.data.drugName} | {item.data.diseaseName} |{" "}
              {item.data.fix ? fixFullName(item.data.fix) : "（なし）"}
            </div>
            <div className="flex items-center gap-1">
              <AppLink className="text-[12px]" onClick={() => doEdit(item)}>編集</AppLink>
              <AppLink className="text-[12px]" onClick={() => void doDelete(item)}>削除</AppLink>
            </div>
          </div>
        ))}
      </div>
      {editTarget && (
        <EditDrugDiseaseDialog
          isOpen={true}
          onClose={() => setEditTarget(null)}
          item={editTarget.data}
          title={isNew ? "薬剤病名の追加" : "薬剤病名の編集"}
          onEnter={handleEditEnter}
        />
      )}
    </div>
  );
}
