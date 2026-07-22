"use client";

import { useEffect, useRef, useState } from "react";
import { getConfig, setConfig, searchIyakuhinMaster, listIyakuhinMasterByIppanmei } from "@/lib/api";
import { DateWrapper } from "@/lib/date-wrapper";
import type { IyakuhinMaster } from "@/lib/models/iyakuhin-master";
import AppButton from "@/components/ui-app/AppButton";
import AppInput from "@/components/ui-app/AppInput";
import AppLink from "@/components/ui-app/AppLink";

interface DrugNameConvPaneProps {
  onClose: () => void;
}

export default function DrugNameConvPane({ onClose }: DrugNameConvPaneProps) {
  const [map, setMap] = useState<Record<string, string>>({});
  const [matched, setMatched] = useState<[number, string, string][]>([]);
  const [serialId, setSerialId] = useState(1);
  const [searchText, setSearchText] = useState("");
  const [editing, setEditing] = useState<{ id: number; srcName: string; dstName: string } | null>(null);

  useEffect(() => {
    loadMap();
  }, []);

  async function loadMap() {
    const data = await getConfig("drug-name-conv") as Record<string, string> | null;
    const m = data ?? {};
    setMap(m);
    rebuildMatched(m);
  }

  function doNew() {
    setEditing({ id: serialId, srcName: "", dstName: "" });
    setSerialId((s) => s + 1);
  }

  function doSearch() {
    const t = searchText.trim();
    const keys = Object.keys(map)
      .filter((key) => key.includes(t) || map[key].includes(t))
      .sort((a, b) => a.localeCompare(b, "ja"));
    let sid = serialId;
    const results: [number, string, string][] = keys.map((key) => [sid++, key, map[key]]);
    setSerialId(sid);
    setMatched(results);
  }

  function doItemSelect(id: number, src: string, dst: string) {
    setEditing({ id, srcName: src, dstName: dst });
    setSearchText("");
    setMatched([]);
  }

  function rebuildMatched(m: Record<string, string>) {
    let sid = serialId;
    const keys = Object.keys(m).sort((a, b) => a.localeCompare(b, "ja"));
    const all: [number, string, string][] = keys.map((key) => [sid++, key, m[key]]);
    setSerialId(sid);
    setMatched(all);
  }

  async function doEditorEnter(srcName: string, dstName: string) {
    if (srcName === "" || dstName === "") return;
    const newMap = { ...map, [srcName]: dstName };
    setMap(newMap);
    await setConfig("drug-name-conv", newMap);
    setEditing(null);
    rebuildMatched(newMap);
  }

  async function doEditorDelete(srcName: string) {
    const newMap = { ...map };
    delete newMap[srcName];
    setMap(newMap);
    await setConfig("drug-name-conv", newMap);
    setEditing(null);
    rebuildMatched(newMap);
  }

  return (
    <div>
      <div className="flex justify-between items-center mb-1.5">
        <div className="font-bold">薬品名変換管理</div>
        <AppButton size="sm" variant="outline" onClick={onClose}>閉じる</AppButton>
      </div>
      <div>
        {/* Search */}
        <div>
          <div className="mb-1.5">
            <AppButton size="xs" onClick={doNew}>新規</AppButton>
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
            <AppButton size="sm" type="submit">絞り込み</AppButton>
          </form>
          <div className="max-h-[200px] overflow-y-auto">
            {matched.map(([id, src, dst]) => (
              <div
                key={id}
                className="cursor-pointer hover:bg-gray-100 px-1 py-0.5"
                onClick={() => doItemSelect(id, src, dst)}
              >
                {src} → {dst}
              </div>
            ))}
          </div>
        </div>
        {/* Editor */}
        <div className="mt-2.5">
          {editing && (
            <DrugNameConvEdit
              key={editing.id}
              srcName={editing.srcName}
              dstName={editing.dstName}
              onEnter={doEditorEnter}
              onDelete={doEditorDelete}
              onCancel={() => setEditing(null)}
            />
          )}
        </div>
      </div>
    </div>
  );
}

interface DrugNameConvEditProps {
  srcName: string;
  dstName: string;
  onEnter: (srcName: string, dstName: string) => void;
  onDelete: (srcName: string) => void;
  onCancel: () => void;
}

function DrugNameConvEdit({
  srcName: initialSrc,
  dstName: initialDst,
  onEnter,
  onDelete,
  onCancel,
}: DrugNameConvEditProps) {
  const [srcName, setSrcName] = useState(initialSrc);
  const [searchText, setSearchText] = useState(initialDst);
  const [masters, setMasters] = useState<IyakuhinMaster[]>([]);
  const [dstMaster, setDstMaster] = useState<IyakuhinMaster | undefined>(undefined);
  const [chooseIppanmei, setChooseIppanmei] = useState(false);
  const [showMasterSearch, setShowMasterSearch] = useState(false);
  const [masterSearchText, setMasterSearchText] = useState("");
  const at = DateWrapper.fromDate(new Date()).asSqlDate();

  useEffect(() => {
    if (initialDst !== "") {
      initResolve();
    }
  }, []);

  async function initResolve() {
    if (initialDst.startsWith("【般】")) {
      const ms = await listIyakuhinMasterByIppanmei(initialDst, at);
      if (ms.length > 0) {
        setDstMaster(ms[0]);
        setChooseIppanmei(true);
      }
    } else {
      const ms = await searchIyakuhinMaster(initialDst, at);
      if (ms.length === 1) {
        setDstMaster(ms[0]);
        setChooseIppanmei(false);
      }
    }
  }

  const masterSearchInputRef = useRef<HTMLInputElement>(null);

  function doOpenMasterSearch() {
    setMasterSearchText(srcName);
    setMasters([]);
    setShowMasterSearch(true);
    requestAnimationFrame(() => {
      masterSearchInputRef.current?.select();
    });
  }

  async function doMasterSearch() {
    const t = masterSearchText.trim();
    if (t === "") return;
    if (t.startsWith("【般】")) {
      setMasters(await listIyakuhinMasterByIppanmei(t, at));
    } else {
      setMasters(await searchIyakuhinMaster(t, at));
    }
  }

  function doMasterSelect(m: IyakuhinMaster) {
    setDstMaster(m);
    setSearchText(m.name);
    setChooseIppanmei(false);
    setMasters([]);
    setShowMasterSearch(false);
  }

  function doConvertToIppanmei() {
    if (dstMaster && dstMaster.ippanmei !== "") {
      setSearchText(dstMaster.ippanmei);
      setChooseIppanmei(true);
    }
  }

  const isResolved = dstMaster && (chooseIppanmei
    ? dstMaster.ippanmei === searchText
    : dstMaster.name === searchText);

  const canConvertToIppanmei = dstMaster && dstMaster.ippanmei !== "" && !chooseIppanmei && searchText !== dstMaster.ippanmei;

  function doEnter() {
    if (srcName !== "" && dstMaster && isResolved) {
      onEnter(srcName, chooseIppanmei ? dstMaster.ippanmei : dstMaster.name);
    }
  }

  function doDelete() {
    if (srcName === "") return;
    if (!confirm("この変換設定を削除しますか？")) return;
    onDelete(srcName);
  }

  return (
    <div>
      <div className="mb-1.5">
        変換元：
        <AppInput size="sm" value={srcName} onChange={(e) => setSrcName(e.target.value)} />
      </div>
      {srcName === "" && (
        <div className="border border-[#feb2b2] p-1.5 text-[#e53e3e] mb-1.5 text-sm">
          変換元が空白です
        </div>
      )}
      <form
        className="mb-1.5"
        onSubmit={(e) => { e.preventDefault(); doMasterSearch(); }}
      >
        変換先：
        <AppInput
          size="sm"
          value={searchText}
          onChange={(e) => setSearchText(e.target.value)}
        />
        <div className="mt-1 text-sm">
          <AppLink onClick={doOpenMasterSearch} className="mr-1.5">マスター検索</AppLink>
          {canConvertToIppanmei && (
            <AppLink onClick={doConvertToIppanmei}>一般名へ</AppLink>
          )}
        </div>
      </form>
      {!isResolved && !showMasterSearch && (
        <div className="border border-[#feb2b2] p-1.5 text-[#e53e3e] mb-1.5 text-sm">
          マスター検索が必要です
        </div>
      )}
      {showMasterSearch && (
        <div className="mb-1.5">
          <form
            className="flex gap-1 mb-1"
            onSubmit={(e) => { e.preventDefault(); doMasterSearch(); }}
          >
            <AppInput
              ref={masterSearchInputRef}
              size="sm"
              className="flex-1"
              value={masterSearchText}
              onChange={(e) => setMasterSearchText(e.target.value)}
              autoFocus
            />
            <AppButton size="sm" type="submit">検索</AppButton>
          </form>
        </div>
      )}
      <div className="max-h-[200px] overflow-y-auto mb-1.5">
        {masters.map((m) => (
          <div
            key={m.iyakuhincode}
            className="cursor-pointer hover:bg-gray-100 px-1 py-0.5"
            onClick={() => doMasterSelect(m)}
          >
            {m.name}
          </div>
        ))}
      </div>
      <div className="flex items-center gap-1.5">
        {srcName !== "" && (
          <AppLink onClick={doDelete}>削除</AppLink>
        )}
        {srcName !== "" && isResolved && (
          <AppButton size="sm" onClick={doEnter}>入力</AppButton>
        )}
        <AppButton size="sm" variant="outline" onClick={onCancel}>キャンセル</AppButton>
      </div>
    </div>
  );
}
