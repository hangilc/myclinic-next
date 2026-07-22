"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { getConfig, setConfig } from "@/lib/api";
import {
  createId,
  parseShinryouDiseases,
  type Requirement,
  type ShinryouDisease,
} from "@/lib/shinryou-disease";
import { useDiseaseDispatch } from "./disease-state";
import EditShinryouDiseaseDialog from "./EditShinryouDiseaseDialog";
import AppButton from "@/components/ui-app/AppButton";
import AppInput from "@/components/ui-app/AppInput";
import AppLink from "@/components/ui-app/AppLink";

function reqFixRep(fix: { diseaseName: string; adjNames: string[] }): string {
  if (fix.adjNames.length === 0) return fix.diseaseName;
  return `${fix.diseaseName} (${fix.adjNames.join("、")})`;
}

function shinryouRep(item: ShinryouDisease): string {
  switch (item.kind) {
    case "disease-check": {
      let s = `${item.shinryouName}|${item.diseaseName}`;
      if (item.fix) s += `|${reqFixRep(item.fix)}`;
      return s;
    }
    case "multi-disease-check": {
      const d = item.requirements.map((r) => r.diseaseName).join("・");
      let s = `${item.shinryouName}|${d}`;
      const fixes = item.requirements
        .filter((r) => r.fix)
        .map((r) => reqFixRep(r.fix!));
      if (fixes.length > 0) s += `|${fixes.join("、")}`;
      return s;
    }
    case "no-check":
      return `${item.shinryouName}|no-check`;
  }
}

export default function ShinryouDiseases() {
  const dispatch = useDiseaseDispatch();
  const [items, setItems] = useState<ShinryouDisease[]>([]);
  const filterRef = useRef<HTMLInputElement>(null);
  const [filterInput, setFilterInput] = useState("");
  const [filterText, setFilterText] = useState("");
  const [editTarget, setEditTarget] = useState<ShinryouDisease | null>(null);
  const [isNew, setIsNew] = useState(false);

  const load = useCallback(async () => {
    const raw = await getConfig("shinryou-disease");
    setItems(parseShinryouDiseases(raw));
  }, []);

  useEffect(() => {
    void load();
    filterRef.current?.focus();
  }, [load]);

  async function save(newItems: ShinryouDisease[]) {
    await setConfig("shinryou-disease", newItems);
    setItems(newItems);
    await dispatch({ type: "reload-current" });
  }

  async function doDelete(item: ShinryouDisease) {
    if (!confirm("この診療病名を削除していいですか？")) return;
    await save(items.filter((e) => e.id !== item.id));
  }

  function doEdit(item: ShinryouDisease) {
    setEditTarget(item);
    setIsNew(false);
  }

  function doNew() {
    setEditTarget({
      id: createId(),
      shinryouName: "",
      kind: "disease-check",
      diseaseName: "",
    });
    setIsNew(true);
  }

  async function handleEditEnter(updated: ShinryouDisease) {
    if (isNew) {
      await save([...items, updated]);
    } else if (editTarget) {
      await save(items.map((e) => (e.id === updated.id ? updated : e)));
    }
    setEditTarget(null);
  }

  const filtered = (
    filterText
      ? items.filter((e) => e.shinryouName.includes(filterText))
      : [...items]
  ).sort((a, b) => a.shinryouName.localeCompare(b.shinryouName));

  return (
    <div>
      <div className="flex items-center mb-1.5">
        <AppButton size="xs" onClick={doNew}>
          診療病名新規登録
        </AppButton>
      </div>
      <div className="flex items-center gap-2 mb-1.5">
        <AppInput
          ref={filterRef}
          size="sm"
          className="w-[8em] h-6 text-xs"
          value={filterInput}
          onChange={(e) => setFilterInput(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter") setFilterText(filterInput.trim());
          }}
        />
        <AppButton size="xs" onClick={() => setFilterText(filterInput.trim())}>
          フィルター
        </AppButton>
      </div>
      <div className="max-h-[300px] overflow-y-auto resize-y">
        {filtered.map((item) => (
          <div
            key={item.id}
            className="text-[12px] border-b border-[#eee] py-0.5"
          >
            <div>{shinryouRep(item)}</div>
            <div className="flex items-center gap-1">
              <AppLink className="text-[12px]" onClick={() => doEdit(item)}>
                編集
              </AppLink>
              <AppLink className="text-[12px]" onClick={() => void doDelete(item)}>
                削除
              </AppLink>
            </div>
          </div>
        ))}
      </div>
      {editTarget && (
        <EditShinryouDiseaseDialog
          isOpen={true}
          onClose={() => setEditTarget(null)}
          orig={editTarget}
          title={isNew ? "診療行為病名の追加" : "診療行為病名の編集"}
          onEnter={handleEditEnter}
        />
      )}
    </div>
  );
}
