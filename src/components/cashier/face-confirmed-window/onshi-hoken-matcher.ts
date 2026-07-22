import type { Shahokokuho } from "@/lib/models/shahokokuho";
import type { Koukikourei } from "@/lib/models/koukikourei";
import { checkShahokokuhoInconsistency } from "./shahokokuho-search";
import { checkKoukikoureiInconsistency } from "./koukikourei-search";

export type AvailableHoken = Shahokokuho | Koukikourei;

// Pure matcher: compare onshi hoken against a list of available hoken and
// return [matched, unmatched]. If no available hoken is consistent with the
// onshi hoken, matched is null and unmatched is the whole input list.
// No I/O, no side effects — directly unit-testable.
export function resolveOnshiHoken(
  onshi: AvailableHoken,
  available: AvailableHoken[],
): [AvailableHoken | null, AvailableHoken[]] {
  let matched: AvailableHoken | null = null;
  const unmatched: AvailableHoken[] = [];
  for (const h of available) {
    if (matched === null && isConsistent(onshi, h)) {
      matched = h;
    } else {
      unmatched.push(h);
    }
  }
  return [matched, unmatched];
}

function isConsistent(onshi: AvailableHoken, h: AvailableHoken): boolean {
  if ("shahokokuhoId" in onshi) {
    if (!("shahokokuhoId" in h)) return false;
    return checkShahokokuhoInconsistency(h, onshi).length === 0;
  }
  if (!("koukikoureiId" in h)) return false;
  return checkKoukikoureiInconsistency(h, onshi).length === 0;
}
