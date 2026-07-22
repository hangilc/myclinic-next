import { Roujin } from "../models/roujin";

export class RoujinWrapper {
  roujin: Roujin;

  constructor(roujin: Roujin) {
    this.roujin = roujin;
  }

  static fromModel(roujin: Roujin): RoujinWrapper {
    return new RoujinWrapper(roujin);
  }

  rep(): string {
    return roujinRep(this.roujin.futanWari);
  }
}

export function roujinRep(futanWari: number): string {
  return `老人${futanWari}割`;
}

