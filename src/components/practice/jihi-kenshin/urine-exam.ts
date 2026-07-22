const encodeMap: Record<string, string> = {
  "＋": "+",
  "±": "+/-",
  "－": "-",
  "２": "2",
  "３": "3",
  "４": "4",
};

export function encodeUrineResult(result: string): string {
  return Array.from(result)
    .map((c) => encodeMap[c] ?? c)
    .join("");
}
