import type { PrescInfoData } from "./presc-info";

export function createQrCodeContent(data: PrescInfoData): string {
  return [
    data.保険者番号, data.被保険者証記号 ?? "", data.被保険者証番号,
    data.被保険者証枝番 ?? "", data.患者生年月日, data.引換番号 ?? ""
  ].join(",");
}
