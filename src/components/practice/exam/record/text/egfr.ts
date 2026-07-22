export type Sex = "M" | "F";

export function calcEgfrJsn(cr: number, age: number, sex: Sex): number {
  const base = 194 * Math.pow(cr, -1.094) * Math.pow(age, -0.287);
  return sex === "F" ? base * 0.739 : base;
}

export function calcEgfrCkdEpi2021(cr: number, age: number, sex: Sex): number {
  const kappa = sex === "F" ? 0.7 : 0.9;
  const alpha = sex === "F" ? -0.241 : -0.302;
  const ratio = cr / kappa;
  const minTerm = Math.pow(Math.min(ratio, 1), alpha);
  const maxTerm = Math.pow(Math.max(ratio, 1), -1.2);
  const ageTerm = Math.pow(0.9938, age);
  const femaleMult = sex === "F" ? 1.012 : 1.0;
  return 142 * minTerm * maxTerm * ageTerm * femaleMult;
}

export function extractCreatinineFromKensa(text: string): number | null {
  const m = /^ｸﾚｱﾁﾆﾝ\s+([\d.]+)/m.exec(text);
  if (!m) return null;
  const v = parseFloat(m[1]);
  return Number.isFinite(v) ? v : null;
}
