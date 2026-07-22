import { ConductDrugEx } from "../models/conduct-drug-ex";
import { IyakuhinMaster } from "../models/iyakuhin-master";
import { toZenkaku } from "../zenkaku";

export class ConductDrugExWrapper {
  conductDrugEx: ConductDrugEx;

  constructor(conductDrugEx: ConductDrugEx) {
    this.conductDrugEx = conductDrugEx;
  }

  static fromModel(model: ConductDrugEx): ConductDrugExWrapper {
    return new ConductDrugExWrapper(model);
  }

  master(): IyakuhinMaster {
    return this.conductDrugEx.master;
  }

  amount(): number {
    return this.conductDrugEx.amount;
  }

  rep(): string {
    return `${this.master().name} ${toZenkaku(`${this.amount()}`)}${this.master().unit}`;
  }
}
