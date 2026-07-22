export function createId(): string {
  return crypto.randomUUID();
}

export type ShinryouDisease = {
  id: string;
  shinryouName: string;
} & (DiseaseCheck | MultiDiseaseCheck | NoCheck);

export type DiseaseCheck = {
  kind: "disease-check";
} & Requirement;

interface MultiDiseaseCheck {
  kind: "multi-disease-check";
  requirements: Requirement[];
}

interface NoCheck {
  kind: "no-check";
}

export interface Fix {
  label: string;
  exec: () => Promise<void>;
}

export interface Context {
  enterDisease: (diseaseName: string, adjNames: string[]) => Promise<void>;
}

export interface Requirement {
  diseaseName: string;
  fix?: { diseaseName: string; adjNames: string[] };
}

export function hasMatchingShinryouDiseases(
  shinryouName: string,
  diseaseNames: string[],
  shinryouDiseases: ShinryouDisease[],
  ctx: Context
): true | Fix[] {
  const fixes: Fix[] = [];
  for (const sd of shinryouDiseases) {
    if (shinryouName.indexOf(sd.shinryouName) >= 0) {
      const r = execCheck(sd, diseaseNames, ctx);
      if (r === true) {
        return true;
      } else if (r !== false) {
        fixes.push(r);
      }
    }
  }
  return fixes;
}

function fixItemLabel(f: { diseaseName: string; adjNames: string[] }): string {
  if (f.adjNames.length > 0) {
    return `${f.diseaseName}（${f.adjNames.join("・")}）`;
  } else {
    return f.diseaseName;
  }
}

function createFixFromRequirement(
  req: Requirement,
  ctx: Context
): Fix | undefined {
  if (req.fix) {
    const dname = req.fix.diseaseName;
    const anames = req.fix.adjNames;
    const label = fixItemLabel(req.fix);
    return {
      label: `「${label}」を追加`,
      exec: () => ctx.enterDisease(dname, anames),
    };
  }
  return undefined;
}

export function createFix(
  shinryouDisease: ShinryouDisease,
  ctx: Context,
  diseases: string[]
): Fix | undefined {
  switch (shinryouDisease.kind) {
    case "disease-check": {
      return createFixFromRequirement(shinryouDisease, ctx);
    }
    case "multi-disease-check": {
      const unmet = shinryouDisease.requirements.filter(
        (req) => !isRequirementSatisfied(req, diseases)
      );
      const fixOpts = unmet.map((req) => createFixFromRequirement(req, ctx));
      for (const f of fixOpts) {
        if (!f) return undefined;
      }
      const fixes = fixOpts.filter((f): f is Fix => f != null);
      const label = fixes.map((f) => f.label).join("：");
      return {
        label,
        exec: async () => {
          await Promise.all(fixes.map((f) => f.exec()));
        },
      };
    }
    default: {
      return undefined;
    }
  }
}

function execCheck(
  shinryouDisease: ShinryouDisease,
  diseases: string[],
  ctx: Context
): boolean | Fix {
  switch (shinryouDisease.kind) {
    case "disease-check": {
      if (isRequirementSatisfied(shinryouDisease, diseases)) {
        return true;
      } else {
        return createFix(shinryouDisease, ctx, diseases) ?? false;
      }
    }
    case "multi-disease-check": {
      if (
        isAllRequirementsSatisfied(shinryouDisease.requirements, diseases)
      ) {
        return true;
      } else {
        return createFix(shinryouDisease, ctx, diseases) ?? false;
      }
    }
    case "no-check": {
      return true;
    }
  }
}

function isRequirementSatisfied(
  req: Requirement,
  diseaseNames: string[]
): boolean {
  for (const name of diseaseNames) {
    if (name.indexOf(req.diseaseName) >= 0) {
      return true;
    }
  }
  return false;
}

function isAllRequirementsSatisfied(
  reqs: Requirement[],
  diseaseNames: string[]
): boolean {
  for (const req of reqs) {
    if (!isRequirementSatisfied(req, diseaseNames)) {
      return false;
    }
  }
  return true;
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
function validateRequirement(arg: any): void {
  if (typeof arg !== "object") throw new Error("is not object");
  if (!("diseaseName" in arg)) throw new Error("missing diseaseName property");
  if (typeof arg.diseaseName !== "string")
    throw new Error("diseaseName property is not string");
  if ("fix" in arg) {
    const fix = arg.fix;
    if (typeof fix !== "object") throw new Error("is not object (fix)");
    if (!("diseaseName" in fix))
      throw new Error("missing diseaseName property (fix)");
    if (typeof fix.diseaseName !== "string")
      throw new Error("diseaseName is not string (fix)");
    if (!("adjNames" in fix))
      throw new Error("missing adjNames property (fix)");
    if (!Array.isArray(fix.adjNames))
      throw new Error("adjNames is not Array");
    for (const adj of fix.adjNames) {
      if (typeof adj !== "string")
        throw new Error("adjNames element is not string");
    }
  }
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export function validateShinryouDisease(arg: any): ShinryouDisease {
  if (typeof arg !== "object") throw new Error("not an object");
  if (!("id" in arg)) {
    arg.id = createId();
  } else if (typeof arg.id !== "string") {
    throw new Error("id is not string");
  }
  if (!("shinryouName" in arg))
    throw new Error("missing shinryouName property");
  if (typeof arg.shinryouName !== "string")
    throw new Error("shinryouName is not string");
  if (!("kind" in arg)) throw new Error("missing kind property");
  if (typeof arg.kind !== "string") throw new Error("kind is not string");
  if (arg.kind === "disease-check") {
    validateRequirement(arg);
  } else if (arg.kind === "multi-disease-check") {
    if (!("requirements" in arg))
      throw new Error("missing requirements property");
    for (const req of arg.requirements) {
      validateRequirement(req);
    }
  } else if (arg.kind === "no-check") {
    // nop
  } else {
    throw new Error(`invalid kind: ${arg.kind}`);
  }
  return arg;
}

export function parseShinryouDiseases(raw: unknown): ShinryouDisease[] {
  if (!Array.isArray(raw)) return [];
  const result: ShinryouDisease[] = [];
  for (const item of raw) {
    try {
      result.push(validateShinryouDisease(item));
    } catch (e) {
      console.error("Invalid shinryou-disease entry:", e);
    }
  }
  return result;
}
