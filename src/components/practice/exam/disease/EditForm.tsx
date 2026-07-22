"use client";

import { useState, useId } from "react";
import type { DiseaseData } from "@/lib/models/disease-data";
import type { Disease } from "@/lib/models/disease";
import type { ByoumeiMaster } from "@/lib/models/byoumei-master";
import type { ShuushokugoMaster } from "@/lib/models/shuushokugo-master";
import { DateWrapper } from "@/lib/date-wrapper";
import {
  updateDiseaseEx,
  getDiseaseEx,
  deleteDiseaseEx,
  searchByoumeiMaster,
  searchShuushokugoMaster,
} from "@/lib/api";
import { DateField } from "@/components/date-field/DateField";
import DatePicker from "@/components/date-picker/DatePicker";
import { Calendar } from "lucide-react";
import AppButton from "@/components/ui-app/AppButton";
import AppInput from "@/components/ui-app/AppInput";
import AppLink from "@/components/ui-app/AppLink";

const SUSP_CODE = 8002;
const SMALLEST_POSTFIX_CODE = 8000;
const ZERO_DATE = "0000-00-00";

const SUSP_MASTER: ShuushokugoMaster = {
  shuushokugocode: 8002,
  name: "の疑い",
};

type SearchItem =
  | { kind: "byoumei"; data: ByoumeiMaster }
  | { kind: "shuushokugo"; data: ShuushokugoMaster };

interface EndReasonDef {
  code: string;
  label: string;
}

const AllEndReasons: EndReasonDef[] = [
  { code: "N", label: "継続" },
  { code: "C", label: "治癒" },
  { code: "S", label: "中止" },
  { code: "D", label: "死亡" },
];

function diseaseFullName(
  byoumeiMaster: ByoumeiMaster | undefined,
  shuushokugoMasters: ShuushokugoMaster[],
): string {
  const pres: string[] = [];
  const posts: string[] = [];
  for (const m of shuushokugoMasters) {
    if (m.shuushokugocode < SMALLEST_POSTFIX_CODE) {
      pres.push(m.name);
    } else {
      posts.push(m.name);
    }
  }
  return pres.join("") + (byoumeiMaster?.name ?? "") + posts.join("");
}

function parseDateOrNull(dateStr: string): DateWrapper | null {
  if (!dateStr || dateStr === ZERO_DATE) return null;
  return DateWrapper.from(dateStr);
}

interface EditFormProps {
  data: DiseaseData;
  onEnter: (updated: DiseaseData) => void;
  onDelete: (diseaseId: number) => void;
  onCancel: () => void;
}

export default function EditForm({
  data,
  onEnter,
  onDelete,
  onCancel,
}: EditFormProps) {
  const id = useId();
  const [byoumeiMaster, setByoumeiMaster] = useState<ByoumeiMaster>(
    data.byoumeiMaster,
  );
  const [adjMasters, setAdjMasters] = useState<ShuushokugoMaster[]>(
    data.adjList.map((a) => a.shuushokugoMaster),
  );
  const [startDate, setStartDate] = useState<DateWrapper>(
    DateWrapper.from(data.disease.startDate),
  );
  const [endDate, setEndDate] = useState<DateWrapper | null>(
    parseDateOrNull(data.disease.endDate),
  );
  const [endReason, setEndReason] = useState(data.disease.endReasonStore);
  const [errors, setErrors] = useState<string[]>([]);
  const [startPickerOpen, setStartPickerOpen] = useState(false);
  const [endPickerOpen, setEndPickerOpen] = useState(false);
  const [showSearch, setShowSearch] = useState(false);
  const [searchText, setSearchText] = useState("");
  const [searchKind, setSearchKind] = useState<"byoumei" | "shuushokugo">(
    "byoumei",
  );
  const [searchItems, setSearchItems] = useState<SearchItem[]>([]);

  const fullName = diseaseFullName(byoumeiMaster, adjMasters);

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

  function doSelectItem(item: SearchItem) {
    if (item.kind === "byoumei") {
      setByoumeiMaster(item.data);
    } else {
      setAdjMasters((prev) => [...prev, item.data]);
    }
  }

  async function doEnter() {
    setErrors([]);
    const disease: Disease = {
      diseaseId: data.disease.diseaseId,
      patientId: data.disease.patientId,
      shoubyoumeicode: byoumeiMaster.shoubyoumeicode,
      startDate: startDate.asSqlDate(),
      endDate:
        endReason === "N" ? ZERO_DATE : (endDate?.asSqlDate() ?? ZERO_DATE),
      endReasonStore: endReason,
    };
    if (endReason !== "N" && !endDate) {
      setErrors(["終了日を入力してください。"]);
      return;
    }
    try {
      const ok = await updateDiseaseEx(
        disease,
        adjMasters.map((m) => m.shuushokugocode),
      );
      if (!ok) {
        setErrors(["症病名の更新に失敗しました。"]);
        return;
      }
      const updated = await getDiseaseEx(data.disease.diseaseId);
      onEnter(updated);
    } catch (ex) {
      const message = ex instanceof Error ? ex.message : String(ex);
      setErrors([message]);
    }
  }

  function doSusp() {
    if (!adjMasters.some((m) => m.shuushokugocode === SUSP_CODE)) {
      setAdjMasters([...adjMasters, SUSP_MASTER]);
    }
  }

  function doDelAdj() {
    setAdjMasters([]);
  }

  async function doDelete() {
    if (!window.confirm("この病名を削除していいですか？")) return;
    try {
      await deleteDiseaseEx(data.disease.diseaseId);
      onDelete(data.disease.diseaseId);
    } catch (ex) {
      const message = ex instanceof Error ? ex.message : String(ex);
      setErrors([message]);
    }
  }

  return (
    <div>
      {errors.length > 0 && (
        <div className="my-2.5 text-[red]">
          {errors.map((err, i) => (
            <div key={i}>{err}</div>
          ))}
        </div>
      )}
      <div>
        名前：
        <span className="font-bold">{fullName}</span>
        <AppLink className="ml-2 text-[13px]" onClick={() => setShowSearch(!showSearch)}>
          {showSearch ? "▲変更" : "▼変更"}
        </AppLink>
      </div>
      {showSearch && (
        <div className="my-1.5 p-1.5 border border-gray-200 rounded-[4px]">
          <div className="mb-1">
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
          </div>
          <div className="flex items-center gap-3 my-1 text-[13px]">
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
                onClick={() => doSelectItem(item)}
              >
                {item.data.name}
              </div>
            ))}
          </div>
        </div>
      )}
      <div className="text-[13px] mt-1 relative">
        <div className="flex items-center gap-1.5">
          <div className="text-sm">開始日:</div>
          <DateField date={startDate} onChange={setStartDate} />
          <AppLink onClick={() => setStartPickerOpen(!startPickerOpen)}>
            <Calendar size={16} />
          </AppLink>
        </div>
        {startPickerOpen && (
          <DatePicker
            onCancel={() => setStartPickerOpen(false)}
            onEnter={(dw) => { setStartDate(dw); setStartPickerOpen(false); }}
            anchor={startDate}
          />
        )}
      </div>
      <div className="text-[13px] mt-1 relative">
        <div className="flex items-center gap-1.5">
          <div className="text-sm">終了日:</div>
          {endDate ? (
            <DateField date={endDate} onChange={setEndDate} />
          ) : (
            <div className="text-sm text-gray-500">（未設定）</div>
          )}
          <AppLink
            onClick={() => {
              if (!endDate) setEndDate(DateWrapper.today());
              setEndPickerOpen(!endPickerOpen);
            }}
          >
            <Calendar size={16} />
          </AppLink>
        </div>
        {endPickerOpen && (
          <DatePicker
            onCancel={() => setEndPickerOpen(false)}
            onEnter={(dw) => { setEndDate(dw); setEndPickerOpen(false); }}
            anchor={endDate ?? DateWrapper.today()}
          />
        )}
      </div>
      <div className="flex items-center gap-2.5 text-[13px]">
        {AllEndReasons.map((reason) => (
          <div
            key={reason.code}
            className="flex items-center gap-1 cursor-pointer"
            onClick={() => setEndReason(reason.code)}
          >
            <input
              type="radio"
              name={`${id}-end-reason`}
              value={reason.code}
              checked={endReason === reason.code}
              onChange={() => setEndReason(reason.code)}
            />
            <div className="text-sm">{reason.label}</div>
          </div>
        ))}
      </div>
      <div className="flex flex-wrap items-center gap-2.5 mt-1.5">
        <AppButton size="xs" onClick={() => void doEnter()}>
          入力
        </AppButton>
        <AppLink onClick={doSusp}>の疑い</AppLink>
        <AppLink onClick={doDelAdj}>修飾語削除</AppLink>
        <AppLink onClick={() => void doDelete()}>削除</AppLink>
        <AppLink onClick={onCancel}>キャンセル</AppLink>
      </div>
    </div>
  );
}
