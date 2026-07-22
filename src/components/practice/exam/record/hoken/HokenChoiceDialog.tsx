"use client";

import { useEffect, useMemo, useState } from "react";
import type { Visit } from "@/lib/models/visit";
import type { Shahokokuho } from "@/lib/models/shahokokuho";
import type { Koukikourei } from "@/lib/models/koukikourei";
import type { Kouhi } from "@/lib/models/kouhi";
import { ShahokokuhoWrapper } from "@/lib/wrappers/shahokokuho-wrapper";
import { KoukikoureiWrapper } from "@/lib/wrappers/koukikourei-wrapper";
import { KouhiWrapper } from "@/lib/wrappers/kouhi-wrapper";
import { findOnshi, setOnshi } from "@/lib/api";
import {
  onshiConfirmHoken,
  parseStoredOnshi,
  type OnshiResult,
  type ParsedResultItem,
} from "@/lib/onshi/onshi-confirm";
import { cn } from "@/lib/utils";
import AppDialog from "@/components/ui-app/AppDialog";
import AppButton from "@/components/ui-app/AppButton";
import AppLink from "@/components/ui-app/AppLink";

interface HokenChoiceDialogProps {
  isOpen: boolean;
  onClose: () => void;
  visit: Visit;
  shahokokuhoList: Shahokokuho[];
  koukikoureiList: Koukikourei[];
  kouhiList: Kouhi[];
  visitDate?: string;
  onEnter?: (payload: {
    shahokokuhoId: number;
    koukikoureiId: number;
    kouhiIds: number[];
  }) => void;
  onMemo?: (kouhi: Kouhi) => void;
}

interface HokenItem {
  id: string;
  kind: "shahokokuho" | "koukikourei";
  hoken: Shahokokuho | Koukikourei;
  checked: boolean;
  showDetail: boolean;
  confirm: OnshiResult | undefined;
  showOnshiDetail: boolean;
}

interface KouhiItem {
  kouhi: Kouhi;
  checked: boolean;
  showDetail: boolean;
}

export default function HokenChoiceDialog({
  isOpen,
  onClose,
  visit,
  shahokokuhoList,
  koukikoureiList,
  kouhiList,
  visitDate,
  onEnter,
  onMemo
}: HokenChoiceDialogProps) {
  const [hokenItems, setHokenItems] = useState<HokenItem[]>([]);
  const [kouhiItems, setKouhiItems] = useState<KouhiItem[]>([]);
  const [errors, setErrors] = useState<string[]>([]);

  const selectedKouhiIds = useMemo(
    () =>
      kouhiItems
        .filter((item) => item.checked)
        .map((item) => item.kouhi.kouhiId)
        .slice(0, 3),
    [kouhiItems]
  );

  useEffect(() => {
    if (!isOpen) {
      return;
    }
    setErrors([]);
    const items = makeHokenItems(visit, shahokokuhoList, koukikoureiList);
    setHokenItems(items);
    setKouhiItems(makeKouhiItems(visit, kouhiList));
    void findOnshi(visit.visitId).then((onshi) => {
      if (onshi) {
        const parsed = parseStoredOnshi(onshi.kakunin);
        setHokenItems((prev) =>
          prev.map((item) => {
            if (item.checked) {
              return { ...item, confirm: parsed };
            }
            return item;
          })
        );
      }
    });
  }, [isOpen, visit, shahokokuhoList, koukikoureiList, kouhiList]);

  const selectedHokenCount = hokenItems.filter((item) => item.checked).length;

  function handleToggleHoken(id: string) {
    setHokenItems((prev) =>
      prev.map((item) =>
        item.id === id ? { ...item, checked: !item.checked } : item
      )
    );
  }

  function handleToggleKouhi(id: number) {
    setKouhiItems((prev) =>
      prev.map((item) =>
        item.kouhi.kouhiId === id
          ? { ...item, checked: !item.checked }
          : item
      )
    );
  }

  function handleToggleHokenDetail(id: string) {
    setHokenItems((prev) =>
      prev.map((item) =>
        item.id === id ? { ...item, showDetail: !item.showDetail } : item
      )
    );
  }

  function handleToggleKouhiDetail(id: number) {
    setKouhiItems((prev) =>
      prev.map((item) =>
        item.kouhi.kouhiId === id
          ? { ...item, showDetail: !item.showDetail }
          : item
      )
    );
  }

  async function handleOnshiConfirm(item: HokenItem) {
    setErrors([]);
    const date = visitDate ?? visit.visitedAt.substring(0, 10);
    try {
      const result = await onshiConfirmHoken(item.hoken, date);
      if (result.ok) {
        setHokenItems((prev) =>
          prev.map((h) =>
            h.id === item.id ? { ...h, confirm: result.result } : h
          )
        );
        await setOnshi({
          visitId: visit.visitId,
          kakunin: JSON.stringify(result.result.raw),
        });
      } else if (result.error === "inconsistent") {
        setErrors(result.messages);
        setHokenItems((prev) =>
          prev.map((h) =>
            h.id === item.id ? { ...h, confirm: result.result } : h
          )
        );
      } else {
        setErrors([result.message]);
      }
    } catch (ex) {
      const msg = ex instanceof Error ? ex.message : String(ex);
      setErrors([`資格確認エラー：${msg}`]);
    }
  }

  function handleEnter() {
    if (selectedHokenCount > 1) {
      setErrors(["保険は1件だけ選択してください。"]);
      return;
    }
    const selectedShahokokuho = hokenItems.find(
      (item) => item.checked && item.kind === "shahokokuho"
    );
    const selectedKoukikourei = hokenItems.find(
      (item) => item.checked && item.kind === "koukikourei"
    );
    onEnter?.({
      shahokokuhoId:
        selectedShahokokuho && "shahokokuhoId" in selectedShahokokuho.hoken
          ? selectedShahokokuho.hoken.shahokokuhoId
          : 0,
      koukikoureiId:
        selectedKoukikourei && "koukikoureiId" in selectedKoukikourei.hoken
          ? selectedKoukikourei.hoken.koukikoureiId
          : 0,
      kouhiIds: selectedKouhiIds
    });
    onClose();
  }

  return (
    <AppDialog
      open={isOpen}
      onClose={onClose}
      title="保険選択"
      className="max-w-[480px]"
      footer={
        <>
          {selectedHokenCount <= 1 ? (
            <AppButton size="sm" variant="primary" onClick={handleEnter}>
              入力
            </AppButton>
          ) : null}
          <AppButton size="sm" variant="outline" onClick={onClose}>
            キャンセル
          </AppButton>
        </>
      }
    >
      <div className="flex flex-col gap-3">
        {errors.length > 0 ? (
          <div className="flex flex-col gap-1 text-[#e53e3e]">
            {errors.map((error) => (
              <div key={error} className="text-sm">
                {error}
              </div>
            ))}
          </div>
        ) : null}

        <div className="flex flex-col gap-2">
          {hokenItems.map((item) => (
            <div key={item.id} className="rounded-sm">
              <div className="flex flex-wrap items-center gap-2">
                <input
                  type="checkbox"
                  checked={item.checked}
                  onChange={() => handleToggleHoken(item.id)}
                />
                <div className="text-sm">{renderHokenRep(item)}</div>
                {item.confirm ? (
                  <AppLink
                    className="text-xs text-[green]"
                    onClick={() =>
                      setHokenItems((prev) =>
                        prev.map((h) =>
                          h.id === item.id
                            ? { ...h, showOnshiDetail: !h.showOnshiDetail }
                            : h
                        )
                      )
                    }
                  >
                    確認済
                  </AppLink>
                ) : (
                  <AppLink
                    className="text-xs"
                    onClick={() => void handleOnshiConfirm(item)}
                  >
                    資格確認
                  </AppLink>
                )}
                <AppLink
                  className="text-xs"
                  onClick={() => handleToggleHokenDetail(item.id)}
                >
                  詳細
                </AppLink>
              </div>
              {item.showDetail ? (
                <div className="border border-gray-300 rounded-sm p-2 mt-2">
                  {renderHokenDetail(item)}
                </div>
              ) : null}
              {item.showOnshiDetail && item.confirm ? (
                <div className="border border-[#9ae6b4] rounded-sm p-2 mt-2 bg-[#f0fff4]">
                  <div className="text-sm font-bold mb-1">資格確認結果</div>
                  {item.confirm.resultItem ? (
                    <OnshiResultDetail item={item.confirm.resultItem} />
                  ) : (
                    <div>
                      <div className="text-sm mb-1">確認済（詳細データなし）</div>
                      <pre className="text-xs whitespace-pre-wrap overflow-x-auto max-h-[200px] overflow-y-auto">
                        {JSON.stringify(item.confirm.raw, null, 2)}
                      </pre>
                    </div>
                  )}
                </div>
              ) : null}
            </div>
          ))}

          {kouhiItems.map((item) => (
            <div key={item.kouhi.kouhiId}>
              <div className="flex flex-wrap items-center gap-2">
                <input
                  type="checkbox"
                  checked={item.checked}
                  onChange={() => handleToggleKouhi(item.kouhi.kouhiId)}
                />
                <div className="text-sm">{renderKouhiRep(item)}</div>
                <AppLink
                  className={cn("text-xs", !onMemo && "pointer-events-none opacity-50")}
                  onClick={() => onMemo?.(item.kouhi)}
                >
                  メモ
                </AppLink>
                <AppLink
                  className="text-xs"
                  onClick={() => handleToggleKouhiDetail(item.kouhi.kouhiId)}
                >
                  詳細
                </AppLink>
              </div>
              {item.showDetail ? (
                <div className="border border-gray-300 rounded-sm p-2 mt-2">
                  {renderKouhiDetail(item.kouhi)}
                </div>
              ) : null}
            </div>
          ))}
        </div>
      </div>
    </AppDialog>
  );
}

function makeHokenItems(
  visit: Visit,
  shahokokuhoList: Shahokokuho[],
  koukikoureiList: Koukikourei[]
): HokenItem[] {
  const items: HokenItem[] = [];
  for (const hoken of shahokokuhoList) {
    items.push({
      id: `shahokokuho-${hoken.shahokokuhoId}`,
      kind: "shahokokuho",
      hoken,
      checked: visit.shahokokuhoId === hoken.shahokokuhoId,
      showDetail: false,
      confirm: undefined,
      showOnshiDetail: false,
    });
  }
  for (const hoken of koukikoureiList) {
    items.push({
      id: `koukikourei-${hoken.koukikoureiId}`,
      kind: "koukikourei",
      hoken,
      checked: visit.koukikoureiId === hoken.koukikoureiId,
      showDetail: false,
      confirm: undefined,
      showOnshiDetail: false,
    });
  }
  return items;
}

function makeKouhiItems(visit: Visit, kouhiList: Kouhi[]): KouhiItem[] {
  const selectedIds = new Set([
    visit.kouhi1Id,
    visit.kouhi2Id,
    visit.kouhi3Id
  ]);
  return kouhiList.map((kouhi) => ({
    kouhi,
    checked: selectedIds.has(kouhi.kouhiId),
    showDetail: false
  }));
}

function renderHokenRep(item: HokenItem) {
  if (item.kind === "shahokokuho") {
    return ShahokokuhoWrapper.fromModel(item.hoken as Shahokokuho).rep();
  }
  return KoukikoureiWrapper.fromModel(item.hoken as Koukikourei).rep();
}

function renderKouhiRep(item: KouhiItem) {
  return KouhiWrapper.fromModel(item.kouhi).rep();
}

function formatValidUpto(sqldate: string): string {
  return sqldate === "0000-00-00" ? "（期限なし）" : sqldate;
}

function renderHokenDetail(item: HokenItem) {
  if (item.kind === "shahokokuho") {
    const hoken = item.hoken as Shahokokuho;
    return (
      <div className="text-sm leading-[1.6]">
        (S-{hoken.shahokokuhoId}){" "}
        【保険者番号】{hoken.hokenshaBangou}{" "}
        【被保険者記号】{hoken.hihokenshaKigou}{" "}
        【被保険者番号】{hoken.hihokenshaBangou}{" "}
        【枝番】{hoken.edaban}{" "}
        【本人・家族】{hoken.honninStore !== 0 ? "本人" : "家族"}{" "}
        【高齢】{hoken.koureiStore === 0 ? "なし" : `${hoken.koureiStore}割`}{" "}
        【期限開始】{hoken.validFrom}{" "}
        【期限終了】{formatValidUpto(hoken.validUpto)}
      </div>
    );
  }

  const hoken = item.hoken as Koukikourei;
  return (
    <div className="text-sm leading-[1.6]">
      (K-{hoken.koukikoureiId}){" "}
      【保険者番号】{hoken.hokenshaBangou}{" "}
      【被保険者番号】{hoken.hihokenshaBangou}{" "}
      【負担割】{hoken.futanWari}割{" "}
      【期限開始】{hoken.validFrom}{" "}
      【期限終了】{formatValidUpto(hoken.validUpto)}
    </div>
  );
}

function OnshiResultDetail({ item }: { item: ParsedResultItem }) {
  const Row = ({ label, value }: { label: string; value: string | undefined }) =>
    value ? (
      <>
        <div className="text-xs text-gray-600">{label}</div>
        <div className="text-xs">{value}</div>
      </>
    ) : null;

  const g = item.gendogaku;
  return (
    <div className="grid grid-cols-[auto_1fr] gap-x-2.5 gap-y-0">
      <Row label="氏名" value={item.name?.replace("　", " ")} />
      <Row label="よみ" value={item.nameKana} />
      <Row label="保険者証種類" value={item.insuredCardClassification} />
      <Row label="保険者番号" value={item.insurerNumber} />
      <Row label="保険者" value={item.insurerName} />
      <Row label="被保険者記号" value={item.insuredCardSymbol} />
      <Row label="被保険者番号" value={item.insuredIdentificationNumber} />
      <Row label="枝番" value={item.insuredBranchNumber} />
      <Row label="生年月日" value={item.birthdate} />
      <Row label="本人・家族" value={item.personalFamilyClassification} />
      <Row label="世帯主" value={item.insuredName} />
      <Row label="別名" value={item.nameOfOther} />
      <Row label="別名よみ" value={item.nameOfOtherKana} />
      <Row label="性別" value={item.sex} />
      <Row label="性別２" value={item.sex2} />
      <Row label="郵便番号" value={item.postNumber} />
      <Row label="住所" value={item.address} />
      <Row label="交付日" value={item.insuredCertificateIssuanceDate} />
      <Row label="期限開始" value={item.insuredCardValidDate} />
      <Row label="期限終了" value={item.insuredCardExpirationDate} />
      <Row label="後期高齢" value={item.koukikoureiFutanWari != null ? `${item.koukikoureiFutanWari}割` : undefined} />
      <Row label="未就学" value={item.preschoolClassification} />
      <Row label="資格喪失事由" value={item.reasonOfLoss} />
      <Row label="高齢交付日" value={item.elderlyRecipientCertificateDate} />
      <Row label="高齢開始" value={item.elderlyRecipientValidStartDate} />
      <Row label="高齢終了" value={item.elderlyRecipientValidEndDate} />
      <Row label="高齢負担割" value={item.elderlyFutanWari != null ? `${item.elderlyFutanWari}割` : undefined} />
      <Row label="限度額同意" value={item.limitAppConsFlg} />
      <Row label="限度額同意時" value={item.limitAppConsTime} />
      {g && (
        <>
          <Row label="限度額種類" value={g.classification} />
          <Row label="限度額分類" value={g.classificationFlag} />
          <Row label="限度額交付" value={g.date} />
          <Row label="限度額開始" value={g.validStartDate} />
          <Row label="限度額終了" value={g.validEndDate} />
          <Row label="限度額長期" value={g.longTermDate} />
        </>
      )}
    </div>
  );
}

function renderKouhiDetail(kouhi: Kouhi) {
  return (
    <div className="flex flex-col gap-1 text-sm">
      <div>負担者番号: {kouhi.futansha}</div>
      <div>受給者番号: {kouhi.jukyuusha}</div>
      <div>
        有効期間: {kouhi.validFrom} 〜 {kouhi.validUpto}
      </div>
      {kouhi.memo ? <div>メモ: {kouhi.memo}</div> : null}
    </div>
  );
}
