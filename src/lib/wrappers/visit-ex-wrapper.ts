import { VisitEx } from "../models/visit-ex";
import { KouhiWrapper } from "./kouhi-wrapper";
import { KoukikoureiWrapper } from "./koukikourei-wrapper";
import { RoujinWrapper } from "./roujin-wrapper";
import { ShahokokuhoWrapper } from "./shahokokuho-wrapper";

export class VisitExWrapper {
  visitEx: VisitEx;

  constructor(visitEx: VisitEx) {
    this.visitEx = visitEx;
  }

  static fromModel(model: VisitEx): VisitExWrapper {
    return new VisitExWrapper(model);
  }

  hokenRep(): string {
    let terms: string[] = [];
    const hoken = this.visitEx.hoken;

    if (hoken.shahokokuho != null) {
      terms.push(ShahokokuhoWrapper.fromModel(hoken.shahokokuho).rep());
    }
    if (hoken.koukikourei != null) {
      terms.push(KoukikoureiWrapper.fromModel(hoken.koukikourei).rep());
    }
    if (hoken.roujin != null) {
      terms.push(RoujinWrapper.fromModel(hoken.roujin).rep());
    }
    for (let kouhi of hoken.kouhiList) {
      terms.push(KouhiWrapper.fromModel(kouhi).rep());
    }
    if (terms.length === 0) {
      return "自費";
    } else {
      return terms.join("・");
    }
  }
}
