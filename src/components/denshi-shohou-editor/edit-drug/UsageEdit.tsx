import { useEffect, useRef } from "react";
import { z } from "zod";
import { CircleCheck, CircleX, Search, Eraser, ChevronDown } from "lucide-react";
import type { UsageMaster } from "@/lib/models/usage-master";
import {
  selectUsageMasterByUsageName,
  findUsageMasterByUsageName,
  getConfig,
} from "@/lib/api";
import {
  useEditDrugStore,
  clearFocus,
  setUsageCodeMode,
  setUsageSearchText,
  setUsageSearchResult,
  setUsagePresetUsage,
  setUsage,
  endUsageEditing,
  validate,
} from "./edit-drug-store";
import { AppMenu, type AppMenuItem } from "@/components/ui-app/AppMenu";
import AppInput from "@/components/ui-app/AppInput";
import AppLink from "@/components/ui-app/AppLink";

const freeTextCode = "0X0XXXXXXXXX0000";

export default function UsageEdit() {
  const value = useEditDrugStore((s) => s.group.用法レコード);
  const codeMode = useEditDrugStore((s) => s.usage.editCodeMode);
  const searchText = useEditDrugStore((s) => s.usage.editSearchText);
  const searchResult = useEditDrugStore((s) => s.usage.editSearchResult);
  const presetUsage = useEditDrugStore((s) => s.usage.editPresetUsage);
  const focus = useEditDrugStore((s) => s.focus);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (focus === "usage") {
      inputRef.current?.focus();
      clearFocus();
    }
  }, [focus]);

  useEffect(() => {
    getConfig("preset-usage")
      .then((result) => {
        const parsed = z.array(z.string()).safeParse(result);
        if (!parsed.success) {
          console.log("preset-usage config returning:", result);
        }
        setUsagePresetUsage(parsed.success ? parsed.data : []);
      })
      .catch(() => setUsagePresetUsage([]));
  }, []);

  async function handleFormSubmit() {
    const t = searchText.trim();
    if (t === "") return;
    if (codeMode === "master") {
      const results = await selectUsageMasterByUsageName(t);
      setUsageSearchResult(results);
    }
  }

  async function handleSubmitFree() {
    const t = searchText.trim();
    if (t === "") return;
    setUsage({
      ...value,
      用法コード: freeTextCode,
      用法名称: t,
    });
    endUsageEditing();
    await validate();
  }

  async function handleUsageMasterSelect(master: UsageMaster) {
    setUsage({
      ...value,
      用法コード: master.usage_code,
      用法名称: master.usage_name,
    });
    endUsageEditing();
    await validate();
  }

  async function handlePresetUsageClick(preset: string) {
    const trimmed = preset.trim();
    if (trimmed === "") return;
    const freePrefix = "free:";
    if (trimmed.startsWith(freePrefix)) {
      const name = trimmed.substring(freePrefix.length);
      setUsage({
        ...value,
        用法コード: freeTextCode,
        用法名称: name,
      });
    } else {
      const master = await findUsageMasterByUsageName(trimmed);
      if (master) {
        setUsage({
          ...value,
          用法コード: master.usage_code,
          用法名称: master.usage_name,
        });
      }
    }
    endUsageEditing();
    await validate();
  }

  function handleCancel() {
    endUsageEditing();
  }

  const presetItems: AppMenuItem[] = presetUsage.map((preset) => ({
    label: preset,
    onClick: () => void handlePresetUsageClick(preset),
  }));

  return (
    <div>
      <div className="mb-1">
        <label>
          <input
            type="radio"
            checked={codeMode === "master"}
            onChange={() => setUsageCodeMode("master")}
            tabIndex={-1}
          />{" "}
          マスター
        </label>{" "}
        <label>
          <input
            type="radio"
            checked={codeMode === "free"}
            onChange={() => setUsageCodeMode("free")}
            tabIndex={-1}
          />{" "}
          自由文章
        </label>
      </div>
      <form
        className="flex items-center gap-0.5"
        onSubmit={(e) => {
          e.preventDefault();
          handleFormSubmit();
        }}
      >
        <AppInput
          type="text"
          ref={inputRef}
          value={searchText}
          onChange={(e) => setUsageSearchText(e.target.value)}
          onFocus={(e) => e.target.select()}
          size="sm"
          className="max-w-[18em] mr-1"
        />
        {codeMode === "master" ? (
          <AppLink onClick={handleFormSubmit}>
            <Search size={20} />
          </AppLink>
        ) : (
          <AppLink onClick={handleSubmitFree}>
            <CircleCheck size={20} />
          </AppLink>
        )}
        <AppLink onClick={() => setUsageSearchText("")}>
          <Eraser size={20} />
        </AppLink>
        <AppLink onClick={handleCancel}>
          <CircleX size={20} />
        </AppLink>
        <AppMenu
          side="bottom"
          align="start"
          items={presetItems}
          trigger={
            <button type="button" className="cursor-pointer text-[#007bff]">
              <ChevronDown size={20} />
            </button>
          }
        />
      </form>
      {searchResult.length > 0 && (
        <div className="mt-1.5 border border-[gray] h-[10em] overflow-y-auto resize-y text-[14px]">
          {searchResult.map((result) => (
            <div
              key={result.usage_code}
              className="cursor-pointer"
              onClick={() => handleUsageMasterSelect(result)}
            >
              {result.usage_name}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
