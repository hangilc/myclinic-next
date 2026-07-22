import type { ShinryouEx } from "../models/shinryou-ex";

export class ShinryouWrapper {
  shinryouEx: ShinryouEx;

  constructor(shinryouEx: ShinryouEx) {
    this.shinryouEx = shinryouEx;
  }

  static fromModel(model: ShinryouEx): ShinryouWrapper {
    return new ShinryouWrapper(model);
  }

  name(): string {
    return this.shinryouEx.master.name;
  }

  memo(): Record<string, unknown> | undefined {
    return this.shinryouEx.memo;
  }

  rep(): string {
    return this.name();
  }
}

