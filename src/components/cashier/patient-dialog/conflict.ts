// Optimistic concurrency check for patient/hoken forms.
//
// Records in patient, shahokokuho, koukikourei, and kouhi tables can also be
// modified by external apps. To detect concurrent edits, each form snapshots
// the original record on open and re-fetches the current DB row right before
// updating. checkConflict() compares the snapshot against the re-fetched row
// over the fields the form actually edits, and returns per-field diffs.
//
// TODO: when external apps go away, replace this with an updated_at /
// version compare-and-swap done inside the update endpoints (see option 1
// in the design discussion).

export interface FieldSpec<T> {
  key: keyof T & string;
  label: string;
}

export interface FieldDiff {
  field: string;
  label: string;
  original: unknown;
  external: unknown;
  yourEdit: unknown;
}

function normalize(v: unknown): string {
  if (v === null || v === undefined) return "";
  if (typeof v === "string") return v.trim();
  if (typeof v === "number" || typeof v === "boolean") return String(v);
  return JSON.stringify(v);
}

export function checkConflict<T extends Record<string, unknown>>(
  original: T,
  external: T,
  edited: T,
  fields: FieldSpec<T>[]
): FieldDiff[] {
  const diffs: FieldDiff[] = [];
  for (const { key, label } of fields) {
    if (normalize(original[key]) !== normalize(external[key])) {
      diffs.push({
        field: key,
        label,
        original: original[key],
        external: external[key],
        yourEdit: edited[key],
      });
    }
  }
  return diffs;
}

export function formatDiffValue(v: unknown): string {
  if (v === null || v === undefined || v === "") return "（なし）";
  if (v === "0000-00-00") return "（なし）";
  if (typeof v === "string") return v;
  return String(v);
}
