"use client";

import { useEffect, useState } from "react";
import type { ByoumeiMaster } from "@/lib/models/byoumei-master";
import type { ShuushokugoMaster } from "@/lib/models/shuushokugo-master";
import {
  searchByoumeiMaster,
  searchShuushokugoMaster,
  enterDiseaseEx,
  listDiseaseExample,
  resolveByoumeiMasterByName,
  resolveShuushokugoMasterByName,
} from "@/lib/api";
import { useExamState } from "../exam-state";
import { useDiseaseDispatch } from "./disease-state";
import { DateWrapper } from "@/lib/date-wrapper";
import EditableDate from "@/components/EditableDate";
import DatesPopup from "./DatesPopup";
import {
  diseaseExampleSchema,
  diseaseExampleRepr,
  type DiseaseExample,
} from "@/lib/models/disease-example";
import AppButton from "@/components/ui-app/AppButton";
import AppInput from "@/components/ui-app/AppInput";
import AppLink from "@/components/ui-app/AppLink";

const suspCode = 8002;

type SearchItem =
  | { kind: "byoumei"; data: ByoumeiMaster }
  | { kind: "shuushokugo"; data: ShuushokugoMaster }
  | { kind: "example"; data: DiseaseExample };

export default function Add() {
  const { currentPatient } = useExamState();
  const diseaseDispatch = useDiseaseDispatch();
  const [byoumei, setByoumei] = useState<ByoumeiMaster | null>(null);
  const [adjList, setAdjList] = useState<ShuushokugoMaster[]>([]);
  const [startDate, setStartDate] = useState(() => DateWrapper.today());
  const [searchText, setSearchText] = useState("");
  const [searchKind, setSearchKind] = useState<"byoumei" | "shuushokugo">("byoumei");
  const [searchItems, setSearchItems] = useState<SearchItem[]>([]);
  const [examples, setExamples] = useState<DiseaseExample[]>([]);

  useEffect(() => {
    void listDiseaseExample().then((list) => {
      const parsed = list.flatMap((item) => {
        const result = diseaseExampleSchema.safeParse(item);
        return result.success ? [result.data] : [];
      });
      setExamples(parsed);
      setSearchItems(parsed.map((ex) => ({ kind: "example", data: ex })));
    });
  }, []);

  function composedName(): string {
    const pres: string[] = [];
    const posts: string[] = [];
    for (const adj of adjList) {
      if (adj.shuushokugocode < 8000) {
        pres.push(adj.name);
      } else {
        posts.push(adj.name);
      }
    }
    return pres.join("") + (byoumei?.name ?? "") + posts.join("");
  }

  async function doSearch() {
    const t = searchText.trim();
    if (!t) return;
    if (searchKind === "byoumei") {
      const results = await searchByoumeiMaster(t, startDate.asSqlDate());
      setSearchItems(results.map((m) => ({ kind: "byoumei", data: m })));
    } else {
      const results = await searchShuushokugoMaster(t, startDate.asSqlDate());
      setSearchItems(results.map((m) => ({ kind: "shuushokugo", data: m })));
    }
  }

  function doShowExamples() {
    setSearchItems(examples.map((ex) => ({ kind: "example", data: ex })));
  }

  async function doSelectItem(item: SearchItem) {
    if (item.kind === "byoumei") {
      setByoumei(item.data);
    } else if (item.kind === "shuushokugo") {
      setAdjList((prev) => [...prev, item.data]);
    } else {
      const ex = item.data;
      let resolvedByoumei: ByoumeiMaster | null = null;
      if (ex.byoumei != null) {
        const code = await resolveByoumeiMasterByName(ex.byoumei, startDate.asSqlDate());
        if (code != null) {
          resolvedByoumei = { shoubyoumeicode: code, name: ex.byoumei, validFrom: "", validUpto: "" };
        }
      }
      const adjNames = [...ex.preAdjList, ...ex.postAdjList];
      const resolvedAdjs: ShuushokugoMaster[] = [];
      for (const name of adjNames) {
        const code = await resolveShuushokugoMasterByName(name);
        if (code != null) {
          resolvedAdjs.push({ shuushokugocode: code, name });
        }
      }
      if (resolvedByoumei) setByoumei(resolvedByoumei);
      if (resolvedAdjs.length > 0) setAdjList((prev) => [...prev, ...resolvedAdjs]);
    }
  }

  function doSusp() {
    setAdjList((prev) => [...prev, { shuushokugocode: suspCode, name: "の疑い" }]);
  }

  function doDelAdj() {
    setAdjList([]);
  }

  async function doEnter() {
    if (!byoumei || !currentPatient) return;
    await enterDiseaseEx({
      patientId: currentPatient.patientId,
      byoumeicode: byoumei.shoubyoumeicode,
      startDate: startDate.asSqlDate(),
      adjCodes: adjList.map((a) => a.shuushokugocode),
    });
    setByoumei(null);
    setAdjList([]);
    await diseaseDispatch({ type: "reload-current" });
    void diseaseDispatch({ type: "set-mode", mode: "current" });
  }

  function itemLabel(item: SearchItem): string {
    if (item.kind === "example") return diseaseExampleRepr(item.data);
    return item.data.name;
  }

  return (
    <div>
      <div>名称：{composedName()}</div>
      <div className="flex items-center gap-1 my-1 text-[13px]">
        <div>開始日：</div>
        <EditableDate variant="sm" date={startDate} onChange={setStartDate} />
        <DatesPopup
          patientId={currentPatient?.patientId ?? 0}
          onSelect={setStartDate}
        />
      </div>
      <div className="flex items-center gap-2 my-1">
        <AppButton size="xs" onClick={() => void doEnter()} disabled={byoumei == null}>
          入力
        </AppButton>
        <AppLink onClick={doSusp}>の疑い</AppLink>
        <AppLink onClick={doDelAdj}>修飾語削除</AppLink>
      </div>
      <div className="my-1">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            void doSearch();
          }}
          style={{ display: "inline" }}
        >
          <AppInput
            size="sm"
            className="inline-block w-[8em]"
            value={searchText}
            onChange={(e) => setSearchText(e.target.value)}
          />
          <AppButton size="xs" type="submit" className="ml-1">
            検索
          </AppButton>
        </form>
        <AppLink className="ml-2" onClick={doShowExamples}>例</AppLink>
      </div>
      <div className="flex items-center gap-3 my-1">
        <label>
          <input
            type="radio"
            checked={searchKind === "byoumei"}
            onChange={() => setSearchKind("byoumei")}
          />{" "}
          病名
        </label>
        <label>
          <input
            type="radio"
            checked={searchKind === "shuushokugo"}
            onChange={() => setSearchKind("shuushokugo")}
          />{" "}
          修飾語
        </label>
      </div>
      <div className="h-[8em] overflow-y-auto border border-gray-200 p-1">
        {searchItems.map((item, i) => (
          <div
            key={i}
            className="cursor-pointer hover:bg-gray-100"
            onClick={() => void doSelectItem(item)}
          >
            {itemLabel(item)}
          </div>
        ))}
      </div>
    </div>
  );
}
