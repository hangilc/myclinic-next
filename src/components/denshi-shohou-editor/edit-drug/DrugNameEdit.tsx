import { useEffect, useRef } from "react";
import { Search, Eraser, CircleX } from "lucide-react";
import type { KizaiMaster } from "@/lib/models/kizai-master";
import type { 薬品情報 } from "@/lib/denshi-shohou/presc-info";
import type { SearchIyakuhinResult } from "@/lib/denshi-shohou-editor/drug-name-field-types";
import { iyakuhinResultRep } from "@/lib/denshi-shohou-editor/drug-name-field-types";
import {
  useEditDrugStore,
  clearFocus,
  setDrugNameSearchText,
  searchDrugName,
  setByIyakuhinMaster,
  setByIppanmei,
  endDrugNameEditing,
  validate,
  setByPrefab,
  setByKizaiMaster,
} from "./edit-drug-store";
import AppInput from "@/components/ui-app/AppInput";
import AppLink from "@/components/ui-app/AppLink";

export default function DrugNameEdit() {
  const drug = useEditDrugStore((s) => s.drug);
  const group = useEditDrugStore((s) => s.group);
  const drugIndex = useEditDrugStore((s) => s.drugIndex);
  const johoKubun = useEditDrugStore((s) => s.drug.薬品レコード.情報区分);
  const searchText = useEditDrugStore((s) => s.drugName.editSearchText);
  const iyakuhinResults = useEditDrugStore(
    (s) => s.drugName.editIyakuhinResults,
  );
  const kizaiResults = useEditDrugStore((s) => s.drugName.editKizaiResults);
  const focus = useEditDrugStore((s) => s.focus);
  const inputRef = useRef<HTMLInputElement>(null);
  const isNewDrug = drugIndex < 0;

  useEffect(() => {
    if (focus === "drugName") {
      inputRef.current?.focus();
      inputRef.current?.select();
      clearFocus();
    }
  }, [focus]);

  function handleEraseSearchText() {
    const m = /(.+)（[０-９．]+）$/.exec(searchText);
    if (m) {
      setDrugNameSearchText(m[1]);
      inputRef.current?.focus();
      return;
    }
    setDrugNameSearchText("");
    inputRef.current?.focus();
  }

  function handleCancel() {
    endDrugNameEditing();
  }

  async function handleIyakuhinResultSelect(item: SearchIyakuhinResult) {
    switch (item.kind) {
      case "master": {
        setByIyakuhinMaster(item.master);
        break;
      }
      case "ippanmei": {
        setByIppanmei(item.master);
        break;
      }
      case "prefab": {
        setByPrefab(item.prefab, item.master);
        break;
      }
    }
    endDrugNameEditing();
    await validate();
  }

  async function handleKizaiSelect(m: KizaiMaster) {
    setByKizaiMaster(m);
    endDrugNameEditing();
    await validate();
  }

  return (
    <div>
      <form
        className="flex items-center gap-0.5"
        onSubmit={(e) => {
          e.preventDefault();
          searchDrugName();
        }}
      >
        <AppInput
          type="text"
          ref={inputRef}
          value={searchText}
          onChange={(e) => setDrugNameSearchText(e.target.value)}
          onFocus={(e) => e.target.select()}
          size="sm"
          className="max-w-[18em] mr-1"
        />
        <AppLink onClick={searchDrugName}>
          <Search size={20} />
        </AppLink>
        <AppLink onClick={handleEraseSearchText}>
          <Eraser size={20} />
        </AppLink>
        <AppLink onClick={handleCancel}>
          <CircleX size={20} />
        </AppLink>
      </form>
      {johoKubun === "医薬品" && iyakuhinResults.length > 0 && (
        <div className="h-[10em] overflow-y-auto resize-y text-[14px] mt-1.5 border border-[gray] p-1">
          {iyakuhinResults.map((item) => (
            <div
              key={item.id}
              className="cursor-pointer hover:bg-[#eee]"
              onClick={() => handleIyakuhinResultSelect(item)}
            >
              {iyakuhinResultRep(item, isNewDrug)}
            </div>
          ))}
        </div>
      )}
      {johoKubun === "医療材料" && kizaiResults.length > 0 && (
        <div className="h-[10em] overflow-y-auto resize-y text-[14px] mt-1.5 border border-[gray] p-1">
          {kizaiResults.map((m) => (
            <div
              key={m.kizaicode}
              className="cursor-pointer hover:bg-[#eee]"
              onClick={() => handleKizaiSelect(m)}
            >
              {m.name}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
