import EditDrugForm from "./EditDrugForm";
import EditDrugCommands from "./EditDrugCommands";
import {
  useEditDrugStore,
  setEntryAttempted,
  setTimes,
  validate,
} from "./edit-drug-store";
import { FixLib } from "./store-lib/errors";
import AppButton from "@/components/ui-app/AppButton";

export default function EditDrugPane({
  onEnter,
  onCancel,
}: {
  onEnter: () => void;
  onCancel: () => void;
}) {
  const entryAttempted = useEditDrugStore((s) => s.entryAttempted);
  const hasErrors = useEditDrugStore((s) => s.errors.length > 0);
  const handleEnter = async () => {
    const zaikeiKubun =
      useEditDrugStore.getState().group.剤形レコード.剤形区分;
    if (zaikeiKubun !== "内服" && zaikeiKubun !== "頓服") {
      setTimes(1);
    }
    setEntryAttempted(true);
    await validate();
    if (useEditDrugStore.getState().errors.length > 0) {
      return;
    }
    setEntryAttempted(false);
    onEnter();
  };
  return (
    <div className="border-2 border-[#ccc] rounded-[6px] p-2.5 mr-2.5 mb-2.5">
      <EditDrugForm />
      {entryAttempted && hasErrors && (
        <div className="mt-2.5 p-2 bg-[#fff5f5] border border-[#feb2b2] rounded-[4px] text-[14px] text-[#c53030]">
          <div className="flex items-center justify-between gap-2">
            <div>エラーがあるため入力できません。</div>
            <AppButton
              size="xs"
              variant="outline"
              className="bg-white border-[#c53030]"
              onClick={() => {
                setEntryAttempted(false);
                onEnter();
              }}
            >
              エラーを無視して入力
            </AppButton>
          </div>
        </div>
      )}
      <EditDrugCommands onEnter={handleEnter} onCancel={onCancel} />
    </div>
  );
}
