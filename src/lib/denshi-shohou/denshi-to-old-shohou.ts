import type { PrescInfoData } from "./presc-info";
import { unevenDisp } from "./disp/disp-util";
import { toZenkaku } from "../zenkaku";

export function denshiToOldShohou(data: PrescInfoData): string {
  let lines: string[] = [];

  lines.push("院外処方");
  lines.push("Ｒｐ）");

  data.RP剤情報グループ.forEach((rpGroup, index) => {
    for (let i = 0; i < rpGroup.薬品情報グループ.length; i++) {
      const drug = rpGroup.薬品情報グループ[i];
      const name = drug.薬品レコード.薬品名称;
      const amount = toZenkaku(drug.薬品レコード.分量);
      const unit = drug.薬品レコード.単位名;

      let prefix: string;
      if (i === 0) {
        prefix = toZenkaku(`${index + 1})`);
      } else {
        prefix = "　　";
      }
      let drugLine = `${prefix}${name}　${amount}${unit}`;

      if (drug.不均等レコード) {
        let rep = `(${unevenDisp(drug.不均等レコード)})`;
        drugLine += toZenkaku(rep);
      }

      lines.push(drugLine);

      if (drug.薬品補足レコード) {
        drug.薬品補足レコード.forEach(info => {
          if (info.薬品補足情報 === "後発品変更不可") {
            lines.push("　　＠変更不可");
          } else if (info.薬品補足情報 === "先発医薬品患者希望") {
            lines.push("　　＠患者希望");
          } else {
            lines.push(`　　@comment:【${info.薬品補足情報}】`);
          }
        });
      }
    }

    const usage = rpGroup.用法レコード.用法名称;
    const days = toZenkaku(rpGroup.剤形レコード.調剤数量.toString());
    const daysUnit = rpGroup.剤形レコード.剤形区分 === "内服" ? "日分" : "回分";

    lines.push(`　　${usage}　${days}${daysUnit}`);

    if (rpGroup.用法補足レコード && rpGroup.用法補足レコード.length > 0) {
      rpGroup.用法補足レコード.forEach(suppl => {
        lines.push(`　　@comment:${suppl.用法補足情報}`);
      });
    }
  });

  switch (data.保険一部負担金区分) {
    case "高齢者一般": {
      lines.push("@memo:高９");
      break;
    }
    case "高齢者８割": {
      lines.push("@memo:高８");
      break;
    }
    case "高齢者７割": {
      lines.push("@memo:高７");
      break;
    }
    default: break;
  }

  if (data.備考レコード && data.備考レコード.length > 0) {
    data.備考レコード.forEach(remark => {
      lines.push(`@memo:${remark.備考}`);
    });
  }

  if (data.提供情報レコード?.提供診療情報レコード) {
    data.提供情報レコード.提供診療情報レコード.forEach(info => {
      const drugName = info.薬品名称 ? `【${info.薬品名称}】` : "";
      lines.push(`@memo:${drugName}${info.コメント}`);
    });
  }

  if (data.提供情報レコード?.検査値データ等レコード) {
    data.提供情報レコード.検査値データ等レコード.forEach(test => {
      lines.push(`@memo:${test.検査値データ等}`);
    });
  }

  if (data.使用期限年月日) {
    const year = data.使用期限年月日.substring(0, 4);
    const month = data.使用期限年月日.substring(4, 6);
    const day = data.使用期限年月日.substring(6, 8);
    lines.push(`@有効期限:${year}-${month}-${day}`);
  }

  return lines.join("\n") + "\n";
}
