import type { PrescInfoData, 剤形レコード, 用法レコード, 用法補足レコード, 薬品情報 } from "../presc-info";
import type { IyakuhinMaster } from "@/lib/models/iyakuhin-master";
import type { UsageMaster } from "@/lib/models/usage-master";

export type Source = ({
  kind: "parsed";
  name: string;
  amount: string;
  usage: string;
  times: string | undefined;
} |
{
  kind: "denshi";
  剤形レコード: 剤形レコード;
  用法レコード: 用法レコード;
  用法補足レコード?: 用法補足レコード[];
  薬品情報: 薬品情報;
  ippanmeiState?: IppanmeiState;
}) & { id: number };

export type TargetUsage = {
  kind: "master";
  master: UsageMaster;
} | {
  kind: "free-style";
  text: string;
}

export interface DrugGroupFormInitExtent {
  sourceDrugName?: string;
}

export type Mode = "edit-drug" | "new-drug" | "expire-date" | "bikou" | "joho";

export type Init = { kind: "parsed"; shohousen: unknown; template: PrescInfoData; }
| { kind: "denshi"; data: PrescInfoData };

export type IppanmeiState = {
  kind: "is-ippanmei"
} | {
  kind: "has-ippanmei";
  name: string;
  code: string;
} | {
  kind: "has-no-ippanmei";
};

export function ippanmeiStateFromMaster(m: IyakuhinMaster): IppanmeiState {
  return m.ippanmei
  ? {
      kind: "has-ippanmei",
      name: m.ippanmei,
      code: m.ippanmeicode.toString(),
    }
  : {
      kind: "has-no-ippanmei",
    };
}
