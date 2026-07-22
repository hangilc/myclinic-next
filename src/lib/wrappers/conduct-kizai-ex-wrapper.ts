import { ConductKizaiEx } from "../models/conduct-kizai-ex";
import { KizaiMaster } from "../models/kizai-master";
import { toZenkaku } from "../zenkaku";

export class ConductKizaiExWrapper {
  conductKizaiEx: ConductKizaiEx;

  constructor(conductKizaiEx: ConductKizaiEx) {
    this.conductKizaiEx = conductKizaiEx;
  }

  static fromModel(model: ConductKizaiEx): ConductKizaiExWrapper {
    return new ConductKizaiExWrapper(model);
  }

  master(): KizaiMaster {
    return this.conductKizaiEx.master;
  }

  amount(): number {
    return this.conductKizaiEx.amount;
  }

  rep(): string {
    return `${this.master().name} ${toZenkaku(`${this.amount()}`)}${this.master().unit}`;
  }
}
