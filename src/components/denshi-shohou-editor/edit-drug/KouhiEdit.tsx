import type { KouhiSet } from "@/lib/denshi-shohou/kouhi-set";
import { kouhiRep } from "@/lib/wrappers/kouhi-wrapper";
import {
  useEditDrugStore,
  type FutanValue,
  setKouhiEditValue,
  submitKouhi,
  endKouhiEditing,
} from "./edit-drug-store";
import AppButton from "@/components/ui-app/AppButton";

function RadioGroup({ label, value: v, onValueChange }: {
  label: string;
  value: FutanValue;
  onValueChange: (v: FutanValue) => void;
}) {
  const name = `kouhi-${label}`;
  return (
    <div>
      {label}：
      <label><input type="radio" name={name} checked={v === "undefined"} onChange={() => onValueChange("undefined")} />規定</label>
      <label><input type="radio" name={name} checked={v === "true"} onChange={() => onValueChange("true")} />適用</label>
      <label><input type="radio" name={name} checked={v === "false"} onChange={() => onValueChange("false")} />非適用</label>
    </div>
  );
}

interface KouhiEditProps {
  kouhiSet: KouhiSet;
}

export default function KouhiEdit({ kouhiSet }: KouhiEditProps) {
  const kouhi1Value = useEditDrugStore((s) => s.kouhi.editKouhi1Value);
  const kouhi2Value = useEditDrugStore((s) => s.kouhi.editKouhi2Value);
  const kouhi3Value = useEditDrugStore((s) => s.kouhi.editKouhi3Value);
  const kouhiSpecialValue = useEditDrugStore((s) => s.kouhi.editKouhiSpecialValue);

  function handleEnter() {
    submitKouhi();
    endKouhiEditing();
  }

  function handleCancel() {
    endKouhiEditing();
  }

  return (
    <div className="border border-[gray] p-1.5 select-none">
      {kouhiSet.kouhi1 && (
        <RadioGroup
          label={`${kouhiSet.kouhi1Label()}（${kouhiRep(kouhiSet.kouhi1.公費負担者番号)}）`}
          value={kouhi1Value}
          onValueChange={(v) => setKouhiEditValue("kouhi1", v)}
        />
      )}
      {kouhiSet.kouhi2 && (
        <RadioGroup
          label={`第二公費（${kouhiRep(kouhiSet.kouhi2.公費負担者番号)}）`}
          value={kouhi2Value}
          onValueChange={(v) => setKouhiEditValue("kouhi2", v)}
        />
      )}
      {kouhiSet.kouhi3 && (
        <RadioGroup
          label={`第三公費（${kouhiRep(kouhiSet.kouhi3.公費負担者番号)}）`}
          value={kouhi3Value}
          onValueChange={(v) => setKouhiEditValue("kouhi3", v)}
        />
      )}
      {kouhiSet.kouhiSpecial && (
        <RadioGroup
          label={`特殊公費（${kouhiRep(kouhiSet.kouhiSpecial.公費負担者番号)}）`}
          value={kouhiSpecialValue}
          onValueChange={(v) => setKouhiEditValue("kouhiSpecial", v)}
        />
      )}
      <div className="flex items-center gap-2 mt-1.5">
        <AppButton size="xs" onClick={handleEnter}>決定</AppButton>
        <AppButton size="xs" variant="outline" onClick={handleCancel}>キャンセル</AppButton>
      </div>
    </div>
  );
}
