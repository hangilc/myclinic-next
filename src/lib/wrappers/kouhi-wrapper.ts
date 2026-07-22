import { Kouhi } from "../models/kouhi";

export class KouhiWrapper {
  kouhi: Kouhi;

  constructor(kouhi: Kouhi) {
    this.kouhi = kouhi;
  }

  static fromModel(kouhi: Kouhi): KouhiWrapper {
    return new KouhiWrapper(kouhi);
  }

  memoAsJson(): any {
    const memo = this.kouhi.memo;
    try {
      return memo ? JSON.parse(memo) : {};
    } catch (_ex) {
      console.error("Invalid JSON: ", memo);
      return {};
    }
  }

  rep(): string {
    return kouhiRep(this.kouhi.futansha, this.kouhi.memo ? this.memoAsJson(): undefined)
  }
}

export function kouhiRep(futanshaBangou: number | string, memo?: any): string {
  if (memo && memo.name) {
    return memo.name;
  }
  let s = typeof futanshaBangou === "string" ? futanshaBangou : futanshaBangou.toString();
  // const s = futanshaBangou.toString();
  if (s.length === 8) {
    const fuken = s.substring(2, 4);
    if (fuken === "13") {
      const pre2 = s.substring(0, 2);
      switch (pre2) {
        case "82": return "マル都";
        default: break;
      }
    }
    if (s === "52138013") {
      return "難病";
    } else if (s === "52137015") {
      return "小児慢性";
    } else if (s === "38136016") {
      return "肝炎";
    } else if (s === "38136024") {
      return "肝疾患";
    } else if (s === "51136018") {
      return "難病";
    } else if (s === "51137016") {
      return "特殊医療";
    } else if (s === "82138009") {
      return "透析";
    } else if (s === "82134008") {
      return "被爆者又は小児精神病";
    } else if (s === "82137001") {
      return "大気汚染";
    } else if (s === "82137555") {
      return "大気汚染";
    } else if (s === "87136008") {
      return "妊娠高血圧";
    }
    {
      const rep = tokyoKouhiHoubetsu[s];
      if (rep) {
        return rep;
      }
    }
    switch (s.substring(0, 2)) {
      case "19": return "被爆者一般";
      case "54": return "難病";
      case "83": return "難病";
      case "80": return "心身障害";
      case "81": return "ひとり親";
      case "89": return "高校生";
    }
    switch (s.substring(0, 5)) {
      case "88132":
      case "88138": return "乳幼児";
      case "88134":
      case "88135":
      case "88137":
        return "義務教育";
    }
  }
  return `公費負担（${futanshaBangou}）`;
}

const tokyoKouhiHoubetsu: Record<string, string> = {
  "82137001": "大気汚染関連疾病（負担なし）",
  "82137555": "大気汚染関連疾病（負担なし）",
  "82137670": "大気汚染関連疾病（負担あり）",
  "82137530": "大気汚染関連疾病（負担あり）",
}