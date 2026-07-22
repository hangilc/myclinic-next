import { adaptToCheck as adaptToCheck20250101 } from "./adapt-to-check-2025-01-01";
import { adaptToCheck as adaptToCheck20260601 } from "./adapt-to-check-2026-06-01";
import { AdaptToCheckContext } from "./adapt-to-check-context";

export interface ShinryouCheckProc {
  name: string;
  check: boolean;
}

export type AdaptToCheck = (
  name: string,
  checked: boolean,
  context: AdaptToCheckContext,
) => Promise<ShinryouCheckProc[]>;

const nullCheck: AdaptToCheck = async () => [];

const isDev = process.env.NODE_ENV === "development";
const adaptToCheck20260601Cutoff = isDev ? "2026-05-29" : "2026-06-01";

export function resolveAdaptToCheck(at: string): AdaptToCheck {
  if (isDev && at >= "2026-05-29") {
    return adaptToCheck20260601;
  }
  if (at >= "2026-06-01") {
    return adaptToCheck20260601;
  }
  // if (at >= "2025-01-01") {
  //   return adaptToCheck20250101;
  // }
  return nullCheck;
}
