import { CircleCheck, CircleX } from "lucide-react";
import type { 情報区分 } from "@/lib/denshi-shohou/denshi-shohou";
import {
  useEditDrugStore,
  setJohoKubunEditValue,
  setJohoKubun,
  endJohoKubunEditing,
  validate,
  adjustFocus,
} from "./edit-drug-store";
import AppLink from "@/components/ui-app/AppLink";

export default function JohoKubunEdit() {
  const draft = useEditDrugStore((s) => s.johoKubun.editValue);

  async function handleSubmit() {
    setJohoKubun(draft);
    endJohoKubunEditing();
    adjustFocus();
    await validate();
  }

  function handleCancel() {
    endJohoKubunEditing();
  }

  return (
    <div>
      <div className="flex items-center gap-3">
        <div className="flex items-center gap-3">
          <label className="flex items-center gap-1">
            <input
              type="radio"
              name="joho-kubun"
              checked={draft === "医薬品"}
              onChange={() => setJohoKubunEditValue("医薬品" as 情報区分)}
            />
            医薬品
          </label>
          <label className="flex items-center gap-1">
            <input
              type="radio"
              name="joho-kubun"
              checked={draft === "医療材料"}
              onChange={() => setJohoKubunEditValue("医療材料" as 情報区分)}
            />
            医療材料
          </label>
        </div>
        <div className="flex items-center gap-0.5">
          <AppLink onClick={handleSubmit}>
            <CircleCheck size={20} />
          </AppLink>
          <AppLink onClick={handleCancel}>
            <CircleX size={20} />
          </AppLink>
        </div>
      </div>
    </div>
  );
}
