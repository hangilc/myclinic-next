import type { EditDrugError } from "./store-lib/errors";
import { validate } from "./edit-drug-store";
import JohoKubunField from "./JohoKubunField";
import JohoKubunEdit from "./JohoKubunEdit";
import DrugNameField from "./DrugNameField";
import DrugNameEdit from "./DrugNameEdit";
import UnevenField from "./UnevenField";
import UnevenEdit from "./UnevenEdit";
import DrugAmountField from "./DrugAmountField";
import DrugAmountEdit from "./DrugAmountEdit";
import DrugSupplField from "./DrugSupplField";
import DrugSupplEdit from "./DrugSupplEdit";
import KouhiField from "./KouhiField";
import KouhiEdit from "./KouhiEdit";
import ZaikeiKubunField from "./ZaikeiKubunField";
import ZaikeiKubunEdit from "./ZaikeiKubunEdit";
import UsageField from "./UsageField";
import UsageEdit from "./UsageEdit";
import TimesField from "./TimesField";
import TimesEdit from "./TimesEdit";
import UsageSupplField from "./UsageSupplField";
import UsageSupplEdit from "./UsageSupplEdit";
import { useEditDrugStore } from "./edit-drug-store";
import useDenshiEditorStore from "../denshi-editor-store";
import TagBrowser from "./TagBrowser";
import AppButton from "@/components/ui-app/AppButton";

export default function EditDrugForm() {
  const drug = useEditDrugStore((s) => s.drug);
  const group = useEditDrugStore((s) => s.group);
  const isJohoKubunEditing = useEditDrugStore((s) => s.johoKubun.isEditing);
  const isDrugNameEditing = useEditDrugStore((s) => s.drugName.isEditing);
  const isDrugAmountEditing = useEditDrugStore((s) => s.drugAmount.isEditing);
  const isTimesEditing = useEditDrugStore((s) => s.times.isEditing);
  const isUnevenEditing = useEditDrugStore((s) => s.uneven.isEditing);
  const isDrugSupplEditing = useEditDrugStore((s) => s.drugSuppl.isEditing);
  const isKouhiEditing = useEditDrugStore((s) => s.kouhi.isEditing);
  const isZaikeiKubunEditing = useEditDrugStore((s) => s.zaikei.isEditing);
  const isUsageEditing = useEditDrugStore((s) => s.usage.isEditing);
  const isUsageSupplEditing = useEditDrugStore((s) => s.usageSuppl.isEditing);
  const errors = useEditDrugStore((s) => s.errors);
  const entryAttempted = useEditDrugStore((s) => s.entryAttempted);
  const newDrug = useEditDrugStore((s) => s.newDrug);
  const kouhiSet = useDenshiEditorStore((s) => s.kouhiSet);
  const prefabMemo = useEditDrugStore((s) => s.prefabMemo);

  const suppressAll = newDrug && !entryAttempted;
  const errorsFor = (field: string) =>
    errors.filter(
      (e) => e.field === field && (e.alwaysShow || !suppressAll),
    );

  const johoKubunErrors = errorsFor("johoKubun");
  const drugNameErrors = errorsFor("drugName");
  const unevenErrors = errorsFor("uneven");
  const drugAmountErrors = errorsFor("drugAmount");
  const drugSupplErrors = errorsFor("drugSuppl");
  const kouhiErrors = errorsFor("kouhi");
  const zaikeiKubunErrors = errorsFor("zaikeiKubun");
  const usageErrors = errorsFor("usage");
  const timesErrors = errorsFor("times");
  const usageSupplErrors = errorsFor("usageSuppl");

  const zaikeiKubun = group.剤形レコード.剤形区分;

  return (
    <>
      {/* Title */}
      <div className="p-1.5 font-bold mb-2.5 border-b-2 border-[#ccc]">
        薬品グループ編集
      </div>
      <TagBrowser />

      {/* 情報区分 */}
      <div className="my-1.5">
        <div className="font-bold text-[#999] text-[12px] mt-1.5">
          情報区分
        </div>
        <div>
          {isJohoKubunEditing ? <JohoKubunEdit /> : <JohoKubunField />}
          <DrugErrorBox errors={johoKubunErrors} />
        </div>
      </div>

      {/* 薬品名称 */}
      <div className="my-1.5">
        <div className="font-bold text-[#999] text-[12px] mt-1.5">
          {drug.薬品レコード.情報区分 === "医薬品" ? "薬品" : "器材"}名称
        </div>
        <div>
          {isDrugNameEditing ? <DrugNameEdit /> : <DrugNameField />}
          <DrugErrorBox errors={drugNameErrors} />
        </div>
      </div>

      {/* 不均等レコード */}
      {drug.不均等レコード !== undefined && (
        <div className="my-1.5">
          <div className="font-bold text-[#999] text-[12px] mt-1.5">
            不均等レコード
          </div>
          <div>
            {isUnevenEditing ? <UnevenEdit /> : <UnevenField />}
            <DrugErrorBox errors={unevenErrors} />
          </div>
        </div>
      )}

      {/* 薬品分量 */}
      <div className="my-1.5">
        <div className="font-bold text-[#999] text-[12px] mt-1.5">
          薬品分量
        </div>
        <div>
          {isDrugAmountEditing ? <DrugAmountEdit /> : <DrugAmountField />}
          <DrugErrorBox errors={drugAmountErrors} />
        </div>
      </div>

      {/* 薬品補足 */}
      {drug.薬品補足レコード && drug.薬品補足レコード.length > 0 && (
        <div className="my-1.5">
          <div className="font-bold text-[#999] text-[12px] mt-1.5">
            薬品補足
          </div>
          <div>
            {isDrugSupplEditing ? <DrugSupplEdit /> : <DrugSupplField />}
            <DrugErrorBox errors={drugSupplErrors} />
          </div>
        </div>
      )}

      {/* 公費 */}
      {kouhiSet && !kouhiSet.isEmpty() && (
        <div className="my-1.5">
          <div className="font-bold text-[#999] text-[12px] mt-1.5">
            公費
          </div>
          <div>
            {isKouhiEditing ? (
              <KouhiEdit kouhiSet={kouhiSet} />
            ) : (
              <KouhiField kouhiSet={kouhiSet} />
            )}
            <DrugErrorBox errors={kouhiErrors} />
          </div>
        </div>
      )}

      {/* 剤形区分 */}
      <div className="my-1.5">
        <div className="font-bold text-[#999] text-[12px] mt-1.5">
          剤形区分
        </div>
        <div>
          {isZaikeiKubunEditing ? <ZaikeiKubunEdit /> : <ZaikeiKubunField />}
          <DrugErrorBox errors={zaikeiKubunErrors} />
        </div>
      </div>

      {/* 用法 */}
      <div className="my-1.5">
        <div className="font-bold text-[#999] text-[12px] mt-1.5">
          用法
        </div>
        <div>
          {isUsageEditing ? <UsageEdit /> : <UsageField />}
          <DrugErrorBox errors={usageErrors} />
        </div>
      </div>

      {/* 日数/回数 */}
      {(zaikeiKubun === "内服" || zaikeiKubun === "頓服") && (
        <div className="my-1.5">
          <div className="font-bold text-[#999] text-[12px] mt-1.5">
            {zaikeiKubun === "内服" ? "日数" : "回数"}
          </div>
          <div>
            {isTimesEditing ? <TimesEdit /> : <TimesField />}
            <DrugErrorBox errors={timesErrors} />
          </div>
        </div>
      )}

      {/* 用法補足 */}
      {group.用法補足レコード && group.用法補足レコード.length > 0 && (
        <div className="my-1.5">
          <div className="font-bold text-[#999] text-[12px] mt-1.5">
            用法補足
          </div>
          <div>
            {isUsageSupplEditing ? <UsageSupplEdit /> : <UsageSupplField />}
            <DrugErrorBox errors={usageSupplErrors} />
          </div>
        </div>
      )}

      {/* 処方例メモ */}
      {prefabMemo !== null && (
        <div className="my-1.5 p-1.5 bg-[#ebf8ff] rounded-[4px] text-sm text-[#2c5282]">
          {prefabMemo}
        </div>
      )}
    </>
  );
}

function ErrorEntry({ err }: { err: EditDrugError }) {
  async function handleFix(proc: () => Promise<void>) {
    await proc();
    await validate();
  }
  return (
    <div>
      <div>{err.message}</div>
      {err.fixes.length > 0 && (
        <ul className="mt-1 pl-5 list-disc">
          {err.fixes.map((fix, j) => (
            <li key={j}>
              <span className="text-black">{fix.message}</span>
              <AppButton
                size="xs"
                onClick={() => void handleFix(fix.proc)}
                className="ml-1"
              >
                Fix
              </AppButton>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

function DrugErrorBox({ errors }: { errors: EditDrugError[] }) {
  if (errors.length === 0) return null;
  return (
    <div className="mt-2.5 p-2 bg-[#fff5f5] border border-[#feb2b2] rounded-[4px] text-[14px] text-[#c53030]">
      {errors.map((err, i) => (
        <ErrorEntry key={i} err={err} />
      ))}
    </div>
  );
}
