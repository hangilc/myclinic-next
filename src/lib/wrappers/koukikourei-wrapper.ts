import { Koukikourei } from "../models/koukikourei";

export class KoukikoureiWrapper {
  koukikourei: Koukikourei;

  constructor(koukikourei: Koukikourei) {
    this.koukikourei = koukikourei;
  }

  static fromModel(koukikourei: Koukikourei): KoukikoureiWrapper {
    return new KoukikoureiWrapper(koukikourei);
  }

  rep(): string {
    return koukikoureiRep(this.koukikourei.futanWari);
  }
}

export function koukikoureiRep(futanWari: number): string {
  return `後期高齢${futanWari}割`;
}
