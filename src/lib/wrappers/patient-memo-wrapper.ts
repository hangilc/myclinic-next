export class PatientMemoWrapper {
  data: Record<string, unknown>;

  constructor(memo: Record<string, unknown> | undefined) {
    this.data = memo ?? {};
  }

  getMainDisease(): string | undefined {
    const value = this.data["main-disease"];
    return typeof value === "string" && value.length > 0 ? value : undefined;
  }

  getRezeptName(): string | undefined {
    const value = this.data["rezept-name"];
    return typeof value === "string" && value.length > 0 ? value : undefined;
  }

  setMainDisease(value: string | undefined) {
    this.data["main-disease"] = value;
  }

  toMemo(): Record<string, unknown> | undefined {
    const keys = Object.keys(this.data).filter(k => this.data[k] !== undefined);
    if (keys.length === 0) return undefined;
    return this.data as Record<string, unknown>;
  }
}
