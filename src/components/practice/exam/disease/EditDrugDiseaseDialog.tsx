"use client";

import { FormEvent, useState } from "react";
import { searchByoumeiMaster, searchShuushokugoMaster } from "@/lib/api";
import { DateWrapper } from "@/lib/date-wrapper";
import { fixFullName, type DrugDisease, type DrugDiseaseFix } from "@/lib/drug-disease";
import type { ByoumeiMaster } from "@/lib/models/byoumei-master";
import type { ShuushokugoMaster } from "@/lib/models/shuushokugo-master";
import AppDialog from "@/components/ui-app/AppDialog";
import AppButton from "@/components/ui-app/AppButton";
import AppInput from "@/components/ui-app/AppInput";
import AppLink from "@/components/ui-app/AppLink";

interface Props {
  isOpen: boolean;
  onClose: () => void;
  item: DrugDisease;
  title: string;
  onEnter: (dd: DrugDisease) => Promise<void> | void;
}

function truncateDrugName(name: string): string {
  const i = name.indexOf("錠");
  return i >= 0 ? name.substring(0, i) : name;
}

function isShuushokugoPrefix(m: ShuushokugoMaster): boolean {
  return m.shuushokugocode < 8000;
}

export default function EditDrugDiseaseDialog({
  isOpen,
  onClose,
  item,
  title,
  onEnter,
}: Props) {
  const [drugName, setDrugName] = useState(item.drugName);
  const [diseaseName, setDiseaseName] = useState(item.diseaseName);
  const [fixPre, setFixPre] = useState<string[]>(item.fix?.pre ?? []);
  const [fixName, setFixName] = useState(item.fix?.name ?? "");
  const [fixPost, setFixPost] = useState<string[]>(item.fix?.post ?? []);
  const [searchText, setSearchText] = useState("");
  const [searchMode, setSearchMode] = useState<"byoumei" | "adj">("byoumei");
  const [byoumeiResult, setByoumeiResult] = useState<ByoumeiMaster[]>([]);
  const [adjResult, setAdjResult] = useState<ShuushokugoMaster[]>([]);

  const today = DateWrapper.fromDate(new Date()).asSqlDate();

  function computeFixFullName(pre: string[], name: string, post: string[]): string {
    if (name === "") return "";
    return fixFullName({ pre, name, post });
  }

  function currentFixFullName(): string {
    return computeFixFullName(fixPre, fixName, fixPost);
  }

  function updateDiseaseNameFromFix(pre: string[], name: string, post: string[]) {
    const full = computeFixFullName(pre, name, post);
    if (full) setDiseaseName(full);
  }

  async function doSearch(e: FormEvent) {
    e.preventDefault();
    const t = searchText.trim();
    if (!t) return;
    if (searchMode === "byoumei") {
      const result = await searchByoumeiMaster(t, today);
      setByoumeiResult(result);
      setAdjResult([]);
    } else {
      const result = await searchShuushokugoMaster(t, today);
      setAdjResult(result);
      setByoumeiResult([]);
    }
  }

  function doByoumeiSelect(name: string) {
    setFixName(name);
    updateDiseaseNameFromFix(fixPre, name, fixPost);
    setSearchText("");
    setByoumeiResult([]);
  }

  function doAdjSelect(m: ShuushokugoMaster) {
    if (isShuushokugoPrefix(m)) {
      const newPre = [...fixPre, m.name];
      setFixPre(newPre);
      updateDiseaseNameFromFix(newPre, fixName, fixPost);
    } else {
      const newPost = [...fixPost, m.name];
      setFixPost(newPost);
      updateDiseaseNameFromFix(fixPre, fixName, newPost);
    }
    setAdjResult([]);
  }

  function clearFix() {
    setFixPre([]);
    setFixName("");
    setFixPost([]);
  }

  async function doEnter() {
    const dn = drugName.trim();
    if (!dn) {
      alert("薬剤名が空白です。");
      return;
    }
    const dsn = diseaseName.trim();
    if (!dsn) {
      alert("傷病名が空白です。");
      return;
    }
    const fix: DrugDiseaseFix | undefined =
      fixName !== "" ? { pre: fixPre, name: fixName, post: fixPost } : undefined;
    const dd: DrugDisease = { drugName: dn, diseaseName: dsn, fix };
    onClose();
    await onEnter(dd);
  }

  return (
    <AppDialog
      open={isOpen}
      onClose={onClose}
      title={title}
      className="max-w-[340px]"
    >
      <div className="flex items-center gap-2 mb-1">
        <div className="text-sm shrink-0">薬剤名：</div>
        <AppInput
          size="sm"
          value={drugName}
          onChange={(e) => setDrugName(e.target.value)}
        />
        <AppLink className="text-xs shrink-0" onClick={() => setDrugName(truncateDrugName(drugName))}>
          短縮
        </AppLink>
      </div>
      <div className="flex items-center gap-2 mb-1">
        <div className="text-sm shrink-0">傷病名：</div>
        <AppInput
          size="sm"
          value={diseaseName}
          onChange={(e) => setDiseaseName(e.target.value)}
        />
      </div>
      <div className="flex items-center gap-2 mb-1">
        <div className="text-sm">Ｆｉｘ：</div>
        <div className="text-sm">{currentFixFullName() || "（なし）"}</div>
        <AppButton size="xs" onClick={clearFix}>削除</AppButton>
      </div>
      <div className="flex items-center gap-2 mb-1">
        <AppButton size="sm" onClick={() => void doEnter()}>入力</AppButton>
      </div>
      <div className="border-t border-[#ccc] pt-1 mt-1">
        <div className="flex items-center gap-2 mb-1">
          <label>
            <input
              type="radio"
              checked={searchMode === "byoumei"}
              onChange={() => setSearchMode("byoumei")}
            />
            病名
          </label>
          <label>
            <input
              type="radio"
              checked={searchMode === "adj"}
              onChange={() => setSearchMode("adj")}
            />
            修飾語
          </label>
        </div>
        <form onSubmit={(e) => void doSearch(e)}>
          <div className="flex items-center gap-2">
            <AppInput
              size="sm"
              value={searchText}
              onChange={(e) => setSearchText(e.target.value)}
            />
            <AppButton size="sm" type="submit">検索</AppButton>
          </div>
        </form>
      </div>
      <div className="max-h-[300px] overflow-y-auto mt-1.5 cursor-pointer">
        {searchMode === "byoumei" &&
          byoumeiResult.map((m) => (
            <div
              key={m.shoubyoumeicode}
              className="text-sm px-1 py-0.5 hover:bg-[#ddd]"
              onClick={() => doByoumeiSelect(m.name)}
            >
              {m.name}
            </div>
          ))}
        {searchMode === "adj" &&
          adjResult.map((m) => (
            <div
              key={m.shuushokugocode}
              className="text-sm px-1 py-0.5 hover:bg-[#ddd]"
              onClick={() => doAdjSelect(m)}
            >
              {m.name}
            </div>
          ))}
      </div>
    </AppDialog>
  );
}
