import { CircleCheck, CircleX, ChevronDown, ChevronUp } from "lucide-react";
import type { 剤形区分 } from "@/lib/denshi-shohou/denshi-shohou";
import {
  useEditDrugStore,
  setZaikeiKubunEditValue,
  setZaikeiKubunShowMore,
  setZaikeiKubun,
  endZaikeiKubunEditing,
  validate,
} from "./edit-drug-store";
import AppLink from "@/components/ui-app/AppLink";

const usualValues: 剤形区分[] = ["内服", "頓服", "外用"];
const moreValues: 剤形区分[] = ["内服滴剤", "注射", "医療材料", "不明"];

function isUsual(v: 剤形区分): boolean {
  return v === "内服" || v === "頓服" || v === "外用";
}

export default function ZaikeiKubunEdit() {
  const value = useEditDrugStore((s) => s.group.剤形レコード.剤形区分);
  const draft = useEditDrugStore((s) => s.zaikei.editValue);
  const showMore = useEditDrugStore((s) => s.zaikei.editShowMore);

  async function handleSubmit() {
    setZaikeiKubun(draft);
    endZaikeiKubunEditing();
    await validate();
  }

  function handleCancel() {
    endZaikeiKubunEditing();
  }

  function RadioItem({ v }: { v: 剤形区分 }) {
    return (
      <label className="flex items-center gap-1">
        <input
          type="radio"
          name="zaikei-kubun"
          checked={draft === v}
          onChange={() => setZaikeiKubunEditValue(v)}
        />
        {v}
      </label>
    );
  }

  return (
    <div>
      <div className="flex items-center gap-3">
        <div className="flex items-center gap-3">
          {usualValues.map((v) => (
            <RadioItem key={v} v={v} />
          ))}
        </div>
        <div className="flex items-center gap-1">
          {!showMore ? (
            <AppLink onClick={() => setZaikeiKubunShowMore(true)}>
              <ChevronDown size={20} />
            </AppLink>
          ) : isUsual(value) ? (
            <AppLink onClick={() => setZaikeiKubunShowMore(false)}>
              <ChevronUp size={20} />
            </AppLink>
          ) : null}
          <AppLink onClick={handleSubmit}>
            <CircleCheck size={20} />
          </AppLink>
          <AppLink onClick={handleCancel}>
            <CircleX size={20} />
          </AppLink>
        </div>
      </div>
      {showMore && (
        <div className="flex items-center gap-3 mt-1">
          {moreValues.map((v) => (
            <RadioItem key={v} v={v} />
          ))}
        </div>
      )}
    </div>
  );
}
