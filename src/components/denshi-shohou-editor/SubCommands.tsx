"use client";

import type { PrescInfoData } from "@/lib/denshi-shohou/presc-info";
import AppLink from "@/components/ui-app/AppLink";

interface SubCommandsProps {
  data: PrescInfoData;
  onValidUpto: () => void;
  onAddBikou: () => void;
  onAddClinicalInfo: () => void;
  onAddExamInfo: () => void;
  onReorder: () => void;
  onDrugNameConv: () => void;
  onDrugUsageConv: () => void;
  onDrugPrefab: () => void;
  onAddIppouka: () => void;
  onKasanInfo: () => void;
}

export default function SubCommands({ data, onValidUpto, onAddBikou, onAddClinicalInfo, onAddExamInfo, onReorder, onDrugNameConv, onDrugUsageConv, onDrugPrefab, onAddIppouka, onKasanInfo }: SubCommandsProps) {
  const hasIppouka = data.備考レコード?.some((r) => r.備考 === "一包化") ?? false;
  return (
    <div className="mt-1.5 text-sm flex flex-wrap gap-y-0.5 px-2">
      {data.使用期限年月日 != null ? (
        <AppLink className="mr-1.5 text-gray-400 cursor-default">有効期限</AppLink>
      ) : (
        <AppLink onClick={onValidUpto} className="mr-1.5">有効期限</AppLink>
      )}
      <AppLink onClick={onAddBikou} className="mr-1.5">備考追加</AppLink>
      <AppLink onClick={onAddClinicalInfo} className="mr-1.5">診療情報追加</AppLink>
      <AppLink onClick={onAddExamInfo} className="mr-1.5">検査情報追加</AppLink>
      {data.RP剤情報グループ.length > 1 ? (
        <AppLink onClick={onReorder} className="mr-1.5">順序変更</AppLink>
      ) : (
        <AppLink className="mr-1.5 text-gray-400 cursor-default">順序変更</AppLink>
      )}
      <AppLink onClick={onDrugNameConv} className="mr-1.5">薬品名変換管理</AppLink>
      <AppLink onClick={onDrugUsageConv} className="mr-1.5">用法変換管理</AppLink>
      <AppLink onClick={onDrugPrefab} className="mr-1.5">処方例管理</AppLink>
      {hasIppouka ? (
        <AppLink className="mr-1.5 text-gray-400 cursor-default">一包化</AppLink>
      ) : (
        <AppLink onClick={onAddIppouka} className="mr-1.5">一包化</AppLink>
      )}
      <AppLink onClick={onKasanInfo} className="mr-1.5">加算情報</AppLink>
    </div>
  );
}
