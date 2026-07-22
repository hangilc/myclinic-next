import type { Kouhi } from "../models/kouhi";
import type { VisitEx } from "../models/visit-ex";
import type { PrescInfoData, 公費レコード } from "./presc-info";

export class KouhiSet {
  kouhi1?: 公費レコード;
  kouhi2?: 公費レコード;
  kouhi3?: 公費レコード;
  kouhiSpecial?: 公費レコード;

  constructor(src: {
    第一公費レコード?: 公費レコード;
    第二公費レコード?: 公費レコード;
    第三公費レコード?: 公費レコード;
    特殊公費レコード?: 公費レコード;
  }) {
    this.kouhi1 = src.第一公費レコード;
    this.kouhi2 = src.第二公費レコード;
    this.kouhi3 = src.第三公費レコード;
    this.kouhiSpecial = src.特殊公費レコード;
  }

  static fromPrescInfoData(data: PrescInfoData): KouhiSet {
    return new KouhiSet(data);
  }

  static fromVisitEx(visitEx: VisitEx): KouhiSet {
    const list = visitEx.hoken.kouhiList;
    return new KouhiSet({
      第一公費レコード: kouhiTo公費レコード(list[0]),
      第二公費レコード: kouhiTo公費レコード(list[1]),
      第三公費レコード: kouhiTo公費レコード(list[2]),
    });
  }

  static createEmpty(): KouhiSet {
    return new KouhiSet({});
  }

  isEmpty(): boolean {
    return !this.kouhi1 && !this.kouhi2 && !this.kouhi3 && !this.kouhiSpecial;
  }

  kouhi1Label(): string {
    if (this.kouhi2 || this.kouhi3 || this.kouhiSpecial) {
      return "第一公費";
    } else {
      return "公費";
    }
  }
}

function kouhiTo公費レコード(
  kouhi: Kouhi | undefined,
): 公費レコード | undefined {
  if (kouhi) {
    return {
      公費負担者番号: kouhi.futansha.toString(),
      公費受給者番号: kouhi.jukyuusha.toString(),
    };
  }
  return undefined;
}
