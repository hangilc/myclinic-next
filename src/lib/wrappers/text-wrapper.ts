import { PrescInfoData } from "../denshi-shohou/presc-info";
import type { Text } from "../models/text";

export class TextWrapper {
  text: Text;

  constructor(text: Text) {
    this.text = text;
  }

  static fromModel(model: Text): TextWrapper {
    return new TextWrapper(model);
  }

  getMemo(): ShohouTextMemo | undefined {
    if (!this.text.memo) return undefined;
    try {
      const parsed = JSON.parse(this.text.memo);
      if (parsed && parsed.kind === "shohou") {
        return parsed as ShohouTextMemo;
      }
    } catch {
      return undefined;
    }
  }

  setMemo(memo: ShohouTextMemo | undefined): TextWrapper {
    const newText: Text = {
      ...this.text,
      memo: memo ? JSON.stringify(memo) : undefined,
    }
    this.text = newText;
    return this;
  }

  getModel(): Text {
    return this.text;
  }
}

export interface ShohouTextMemo {
  kind: "shohou";
  shohou: PrescInfoData;
  prescriptionId: string | undefined;
}

