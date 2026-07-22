import { ConductEx } from "../models/conduct-ex";
import { conductKindRep, conductKindToCode } from "../models/conduct-kind";

export class ConductExWrapper {
  conductEx: ConductEx;

  constructor(conductEx: ConductEx) {
    this.conductEx = conductEx;
  }

  static fromModel(model: ConductEx): ConductExWrapper {
    return new ConductExWrapper(model);
  }

  kindRep(): string {
    const kindCode = conductKindToCode(this.conductEx.kind);
    return conductKindRep(kindCode);
  }
}
