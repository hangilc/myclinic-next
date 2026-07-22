"use client";

import { FormEvent, useState } from "react";
import { searchByoumeiMaster, searchShuushokugoMaster } from "@/lib/api";
import { DateWrapper } from "@/lib/date-wrapper";
import type { Requirement, ShinryouDisease } from "@/lib/shinryou-disease";
import type { ByoumeiMaster } from "@/lib/models/byoumei-master";
import type { ShuushokugoMaster } from "@/lib/models/shuushokugo-master";
import AppDialog from "@/components/ui-app/AppDialog";
import AppButton from "@/components/ui-app/AppButton";
import AppInput from "@/components/ui-app/AppInput";
import AppLink from "@/components/ui-app/AppLink";

interface Props {
  isOpen: boolean;
  onClose: () => void;
  orig: ShinryouDisease;
  title: string;
  onEnter: (item: ShinryouDisease) => Promise<void> | void;
}

interface ReqPart {
  id: number;
  req: Requirement;
  editing: boolean;
}

let partSeq = 0;

function initParts(orig: ShinryouDisease): ReqPart[] {
  if (orig.kind === "disease-check") {
    return [{ id: partSeq++, req: { diseaseName: orig.diseaseName, fix: orig.fix }, editing: false }];
  } else if (orig.kind === "multi-disease-check") {
    return orig.requirements.map((r) => ({ id: partSeq++, req: r, editing: false }));
  }
  return [];
}

function reqRep(req: Requirement): string {
  if (!req.diseaseName) return "(未設定)";
  let s = req.diseaseName;
  if (req.fix) {
    let f = req.fix.diseaseName;
    if (req.fix.adjNames.length > 0) {
      f += ` (${req.fix.adjNames.join("、")})`;
    }
    s += `|${f}`;
  }
  return s;
}

// --- RequirementForm as inline sub-component ---

function RequirementForm({
  src,
  onEnter,
  onCancel,
}: {
  src: Requirement;
  onEnter: (r: Requirement) => void;
  onCancel: () => void;
}) {
  const [diseaseName, setDiseaseName] = useState(src.diseaseName);
  const [fixDiseaseName, setFixDiseaseName] = useState(src.fix?.diseaseName ?? "");
  const [fixAdjNames, setFixAdjNames] = useState<string[]>(src.fix?.adjNames ?? []);
  const [searchMode, setSearchMode] = useState<"byoumei" | "shuushokugo">("byoumei");
  const [searchText, setSearchText] = useState("");
  const [byoumeiResult, setByoumeiResult] = useState<ByoumeiMaster[]>([]);
  const [adjResult, setAdjResult] = useState<ShuushokugoMaster[]>([]);

  const today = DateWrapper.fromDate(new Date()).asSqlDate();

  function fixRep(): string {
    if (!fixDiseaseName) return "";
    if (fixAdjNames.length === 0) return fixDiseaseName;
    return `${fixDiseaseName} (${fixAdjNames.join("・")})`;
  }

  async function doSearch(e: FormEvent) {
    e.preventDefault();
    const t = searchText.trim();
    if (!t) return;
    if (searchMode === "byoumei") {
      setByoumeiResult(await searchByoumeiMaster(t, today));
      setAdjResult([]);
    } else {
      setAdjResult(await searchShuushokugoMaster(t, today));
      setByoumeiResult([]);
    }
  }

  function doByoumeiSelect(m: ByoumeiMaster) {
    if (!diseaseName) setDiseaseName(m.name);
    setFixDiseaseName(m.name);
    setSearchText("");
    setSearchMode("shuushokugo");
    setByoumeiResult([]);
  }

  function doAdjSelect(m: ShuushokugoMaster) {
    setFixAdjNames((prev) => [...prev, m.name]);
    setAdjResult([]);
  }

  function doEnter() {
    const dn = diseaseName.trim();
    if (!dn) {
      alert("症病名が設定されていません");
      return;
    }
    const fix = fixDiseaseName
      ? { diseaseName: fixDiseaseName, adjNames: fixAdjNames }
      : undefined;
    onEnter({ diseaseName: dn, fix });
  }

  return (
    <div className="border border-[#ccc] p-1 mt-1 text-[12px]">
      <div className="flex items-center gap-2 mb-0.5">
        <div className="shrink-0">症病名：</div>
        <AppInput
          size="sm"
          className="h-6 text-xs"
          value={diseaseName}
          onChange={(e) => setDiseaseName(e.target.value)}
        />
      </div>
      <div className="mb-0.5">Ｆｉｘ：{fixRep() || "（なし）"}</div>
      <div className="border-t border-[#eee] pt-0.5 mt-0.5">
        <div className="flex items-center gap-2 mb-0.5">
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
              checked={searchMode === "shuushokugo"}
              onChange={() => setSearchMode("shuushokugo")}
            />
            修飾語
          </label>
          {searchMode === "shuushokugo" && (
            <>
              <AppLink className="text-[12px]" onClick={() => setFixAdjNames((p) => [...p, "の疑い"])}>
                の疑い
              </AppLink>
              <AppLink className="text-[12px]" onClick={() => setFixAdjNames([])}>
                修飾語削除
              </AppLink>
            </>
          )}
        </div>
        <form onSubmit={(e) => void doSearch(e)}>
          <div className="flex items-center gap-2">
            <AppInput
              size="sm"
              className="h-6 text-xs"
              value={searchText}
              onChange={(e) => setSearchText(e.target.value)}
            />
            <AppButton size="xs" type="submit">
              検索
            </AppButton>
          </div>
        </form>
        <div className="max-h-[10em] overflow-y-auto mt-0.5 cursor-pointer">
          {byoumeiResult.map((m) => (
            <div
              key={m.shoubyoumeicode}
              className="px-0.5 py-[1px] hover:bg-[#ddd]"
              onClick={() => doByoumeiSelect(m)}
            >
              {m.name}
            </div>
          ))}
          {adjResult.map((m) => (
            <div
              key={m.shuushokugocode}
              className="px-0.5 py-[1px] hover:bg-[#ddd]"
              onClick={() => doAdjSelect(m)}
            >
              {m.name}
            </div>
          ))}
        </div>
      </div>
      <div className="flex items-center gap-2 mt-1">
        <AppButton size="xs" onClick={doEnter}>
          決定
        </AppButton>
        <AppButton size="xs" onClick={onCancel}>
          キャンセル
        </AppButton>
      </div>
    </div>
  );
}

// --- Main Dialog ---

export default function EditShinryouDiseaseDialog({
  isOpen,
  onClose,
  orig,
  title,
  onEnter,
}: Props) {
  const [shinryouName, setShinryouName] = useState(orig.shinryouName);
  const [parts, setParts] = useState<ReqPart[]>(() => initParts(orig));

  function doEnter() {
    const name = shinryouName.trim();
    if (!name) {
      alert("診療行為名が空白です。");
      return;
    }
    for (const part of parts) {
      if (!part.req.diseaseName) {
        alert("病名が設定されていません");
        return;
      }
    }
    let result: ShinryouDisease;
    if (parts.length === 0) {
      result = { id: orig.id, shinryouName: name, kind: "no-check" };
    } else if (parts.length === 1) {
      const r = parts[0].req;
      result = {
        id: orig.id,
        shinryouName: name,
        kind: "disease-check",
        diseaseName: r.diseaseName,
        fix: r.fix,
      };
    } else {
      result = {
        id: orig.id,
        shinryouName: name,
        kind: "multi-disease-check",
        requirements: parts.map((p) => p.req),
      };
    }
    onClose();
    void onEnter(result);
  }

  function doAdd() {
    setParts((prev) => [
      ...prev,
      { id: partSeq++, req: { diseaseName: "" }, editing: true },
    ]);
  }

  function doDeletePart(id: number) {
    setParts((prev) => prev.filter((p) => p.id !== id));
  }

  function toggleEdit(id: number) {
    setParts((prev) =>
      prev.map((p) => (p.id === id ? { ...p, editing: !p.editing } : p))
    );
  }

  function handleReqEnter(id: number, entered: Requirement) {
    setParts((prev) =>
      prev.map((p) =>
        p.id === id ? { ...p, req: entered, editing: false } : p
      )
    );
  }

  return (
    <AppDialog
      open={isOpen}
      onClose={onClose}
      title={title}
      className="max-w-[360px]"
    >
      <div className="flex items-center gap-2 mb-1">
        <div className="text-sm shrink-0">診療行為名：</div>
        <AppInput
          size="sm"
          value={shinryouName}
          onChange={(e) => setShinryouName(e.target.value)}
        />
      </div>
      {parts.map((part) => (
        <div
          key={part.id}
          className="border border-[gray] p-1 mb-1 text-[12px]"
        >
          <div>{reqRep(part.req)}</div>
          <div className="flex items-center gap-1 mt-0.5">
            <AppLink className="text-[12px]" onClick={() => toggleEdit(part.id)}>
              編集
            </AppLink>
            <AppLink className="text-[12px]" onClick={() => doDeletePart(part.id)}>
              削除
            </AppLink>
          </div>
          {part.editing && (
            <RequirementForm
              src={part.req}
              onEnter={(r) => handleReqEnter(part.id, r)}
              onCancel={() => toggleEdit(part.id)}
            />
          )}
        </div>
      ))}
      <div className="border-t border-[#ccc] pt-1 mt-1">
        <div className="flex items-center">
          <AppButton size="xs" onClick={doAdd}>
            要件追加
          </AppButton>
        </div>
      </div>
      <div className="border-t border-[#ccc] pt-1 mt-1">
        <div className="flex items-center gap-2">
          <AppButton size="sm" onClick={doEnter}>
            入力
          </AppButton>
          <AppButton size="sm" onClick={onClose}>
            キャンセル
          </AppButton>
        </div>
      </div>
    </AppDialog>
  );
}
