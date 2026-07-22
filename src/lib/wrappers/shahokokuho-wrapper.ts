import { Shahokokuho } from "../models/shahokokuho";

export class ShahokokuhoWrapper {
  shahokokuho: Shahokokuho;

  constructor(shahokokuho: Shahokokuho) {
    this.shahokokuho = shahokokuho;
  }

  static fromModel(shahokokuho: Shahokokuho): ShahokokuhoWrapper {
    return new ShahokokuhoWrapper(shahokokuho);
  }

  rep(): string {
    return shahokokuhoRep(
      this.shahokokuho.hokenshaBangou,
      this.shahokokuho.koureiStore,
    )
  }
}

export function shahokokuhoRep(
  shahokokuhoHokenshaBangou: number,
  shahokokuhoKoureiFutanWari: number
): string {
  const name: string = shahokokuhoName(shahokokuhoHokenshaBangou)
  if (shahokokuhoKoureiFutanWari === 0) {
    return name;
  } else {
    return `高齢${shahokokuhoKoureiFutanWari}割`;
  }
}

export function shahokokuhoName(hokenshaBangou: number): string {
  if (hokenshaBangou <= 9999) {
    return "政管健保";
  } else if (hokenshaBangou <= 999999) {
    return "国保";
  } else {
    switch (idiv(hokenshaBangou, 1000000)) {
      case 1: return "協会けんぽ";
      case 2: return "船員";
      case 3: return "日雇一般";
      case 4: return "日雇特別";
      case 6: return "組合健保";
      case 7: return "自衛官";
      case 31: return "国家公務員共済";
      case 32: return "地方公務員共済";
      case 33: return "警察公務員共済";
      case 34: return "学校共済";
      case 63: return "特定健保退職";
      case 67: return "国保退職";
      case 72: return "国家公務員共済退職";
      case 73: return "地方公務員共済退職";
      case 74: return "警察公務員共済退職";
      case 75: return "学校共済退職";
      default: return "不明";
    }
  }
}

function idiv(a: number, b: number): number {
  return Math.floor(a / b);
}