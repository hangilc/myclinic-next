import { pad } from "../helper";
import type {  Visit } from "@/lib/models/visit";
import { DateSet } from "../date-set";

export interface 公費レコードData {
  負担者番号: number;
  受給者番号: number;
  診療実日数: number;
  合計点数: number;
  負担金額?: number; // 患者の一部負担金額
  公費給付対象外来一部負担金?: number; //　保険単独と公費併用で、紙レセプトで保険負担金額欄にカッコ付きで記載する金額
}

export function mk公費レコード({
  負担者番号,
  受給者番号,
  診療実日数,
  合計点数,
  負担金額,
  公費給付対象外来一部負担金,
}: 公費レコードData): string {
  return [
    "KO", // 1 レコード識別情報
    負担者番号.toString(), // 2
    pad(受給者番号.toString(), 7, "0"), // 3
    "", // 4 任意給付区分
    診療実日数.toString(), // 5
    合計点数.toString(), // 6
    負担金額?.toString() ?? "", // 7
    公費給付対象外来一部負担金?.toString() ?? "", // 8
    "", // 9 公費給付対象入院一部負担金
    "", // 10 予備
    "", // 11 食事療養・生活療養回数
    "", // 12 食事療養・生活療養合計金額
  ].join(",");
}

export function kouhiRecordJitsuNissuu(kouhiId: number, visits: Visit[]): number {
  let ds = new DateSet();
  visits.forEach(visit => {
    const kouhiIdList = [visit.kouhi1Id, visit.kouhi2Id, visit.kouhi3Id];
    if (kouhiIdList.includes(kouhiId)) {
      ds.add(visit.visitedAt);
    }
  });
  return ds.length;
}


