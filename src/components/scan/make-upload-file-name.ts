export function makeUploadFileName(
  patientId: number,
  kind: string,
  date: Date,
  index: number,
): string {
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  const H = String(date.getHours()).padStart(2, "0");
  const M = String(date.getMinutes()).padStart(2, "0");
  const S = String(date.getSeconds()).padStart(2, "0");
  const ser = String(index).padStart(2, "0");
  return `${patientId}-${kind}-${date.getFullYear()}${m}${d}${H}${M}${S}-${ser}.jpg`;
}
