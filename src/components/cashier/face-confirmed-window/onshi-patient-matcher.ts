import type { Patient } from "@/lib/models/patient";
import type { ResultItem } from "@/lib/onshi-result/ResultItem";
import { toHankaku } from "@/lib/zenkaku";

// Pure matcher: cascading match of an onshi ResultItem against a list of
// candidate patients (typically those with the same birth date).
//
// 1. Full-name match (`lastName + "　" + firstName`) after hankaku/zenkaku
//    normalization — if exactly one, return it.
// 2. `memo["onshi-name"]` match (also normalized) — if exactly one, return it.
// 3. Otherwise return null.
//
// No I/O, no side effects — directly unit-testable.
export function resolveOnshiPatient(
  resultItem: ResultItem,
  candidates: Patient[],
): Patient | null {
  const name = toHankaku(resultItem.name);

  const byName = candidates.filter(
    (p) => name === toHankaku(`${p.lastName}　${p.firstName}`),
  );
  if (byName.length === 1) return byName[0];

  const byOnshiName = candidates.filter((p) => {
    const stored = p.memo?.["onshi-name"];
    return typeof stored === "string" && name === toHankaku(stored);
  });
  if (byOnshiName.length === 1) return byOnshiName[0];

  return null;
}
