export function calcBmi(heightCm: number, weightKg: number): number {
  const heightM = heightCm / 100;
  return weightKg / (heightM * heightM);
}

export function extractHtFromText(text: string): number | null {
  const m = /^HT\s+([\d.]+)\s*cm/mi.exec(text);
  if (!m) return null;
  const v = parseFloat(m[1]);
  return Number.isFinite(v) ? v : null;
}

export function extractBwFromText(text: string): number | null {
  const m = /^BW\s+([\d.]+)\s*kg/mi.exec(text);
  if (!m) return null;
  const v = parseFloat(m[1]);
  return Number.isFinite(v) ? v : null;
}

/**
 * Inserts a `BMI xxx` line immediately after the `BW ...` line. If no `BW`
 * line is found, appends it at the bottom. Returns the new text along with the
 * caret offset at the beginning of the line below the inserted line (or the end
 * of the text if the inserted line is last).
 */
export function insertBmiLine(
  text: string,
  bmiLine: string
): { text: string; caretPos: number } {
  const lines = text.split("\n");
  const idx = lines.findIndex((l) => /^BW\s+[\d.]+\s*kg/i.test(l));
  if (idx === -1) {
    const sep = text.length > 0 && !text.endsWith("\n") ? "\n" : "";
    const newText = `${text}${sep}${bmiLine}`;
    return { text: newText, caretPos: newText.length };
  }
  lines.splice(idx + 1, 0, bmiLine);
  const newText = lines.join("\n");
  const endOfBmi = lines.slice(0, idx + 1).join("\n").length + 1 + bmiLine.length;
  const caretPos = endOfBmi < newText.length ? endOfBmi + 1 : newText.length;
  return { text: newText, caretPos };
}
