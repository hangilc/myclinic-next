import {
  mkdir,
  readdir,
  readFile,
  rename,
  rm,
  stat,
  unlink,
  writeFile,
} from "fs/promises";
import os from "os";
import path from "path";

import YAML from "yaml";
import { DiseaseExample, diseaseExampleSchema } from "../models/disease-example";
import { DateWrapper } from "../date-wrapper";

function expandHome(p: string): string {
  if (p.startsWith("~/")) {
    return path.join(/*turbopackIgnore: true*/ os.homedir(), p.slice(2));
  }
  return p;
}

export class FileOperationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "FileOperationError";
  }
}

function requirePaperScanDir(): string {
  const value = process.env.MYCLINIC_PAPER_SCAN_DIR;
  if (value) {
    return expandHome(value);
  }
  const dataDir = process.env.MYCLINIC_DATA_DIR;
  if (dataDir) {
    return path.join(/*turbopackIgnore: true*/ expandHome(dataDir), "paper-scan");
  }
  throw new FileOperationError("MYCLINIC_PAPER_SCAN_DIR or MYCLINIC_DATA_DIR is not configured");
}

export function requirePortalTmpDir(): string {
  const dataDir = process.env.MYCLINIC_DATA_DIR;
  if( !dataDir ){
    throw new Error("MYCLINIC_DATA_DIR not specified");
  }
  const dir = `${dataDir}/portal-tmp`;
  return dir;
}

export function requireDataDir(): string {
  const value = process.env.MYCLINIC_DATA_DIR;
  if (!value) {
    throw new FileOperationError("MYCLINIC_DATA_DIR is not configured");
  }
  return expandHome(value);
}

export function requireConfigDir(): string {
  return `${requireDataDir()}/config`;
}

function ensureSafeFileName(fileName: string): void {
  if (fileName.includes("/") || fileName.includes("\\")) {
    throw new FileOperationError("invalid file name");
  }
}

function patientPaperScanDir(patientId: number): string {
  return path.join(/*turbopackIgnore: true*/ requirePaperScanDir(), `${patientId}`);
}

function patientPaperScanPath(patientId: number, fileName: string): string {
  ensureSafeFileName(fileName);
  return path.join(/*turbopackIgnore: true*/ patientPaperScanDir(patientId), fileName);
}

function portalTmpPath(fileName: string): string {
  ensureSafeFileName(fileName);
  return path.join(/*turbopackIgnore: true*/ requirePortalTmpDir(), fileName);
}

export async function uploadPatientImage(
  patientId: number,
  formData: FormData,
): Promise<void> {
  const dir = patientPaperScanDir(patientId);
  await mkdir(/*turbopackIgnore: true*/ dir, { recursive: true, mode: 0o744 });

  for (const [, value] of formData.entries()) {
    if (!(value instanceof File)) {
      continue;
    }
    const name = value.name;
    ensureSafeFileName(name);
    const buffer = Buffer.from(await value.arrayBuffer());
    await writeFile(/*turbopackIgnore: true*/ path.join(dir, name), buffer);
  }
}

export async function listPatientImage(
  patientId: number,
): Promise<Array<{ name: string; createdAt: string; size: number }>> {
  const dir = patientPaperScanDir(patientId);
  let entries: Array<{ isFile: () => boolean; name: string }>;
  try {
    entries = (await readdir(/*turbopackIgnore: true*/ dir, { withFileTypes: true })) as Array<{
      isFile: () => boolean;
      name: string;
    }>;
  } catch (error) {
    if (
      error &&
      typeof error === "object" &&
      "code" in error &&
      (error as NodeJS.ErrnoException).code === "ENOENT"
    ) {
      return [];
    }
    throw error;
  }

  const result: Array<{ name: string; createdAt: string; size: number }> = [];
  for (const entry of entries) {
    if (!entry.isFile()) {
      continue;
    }
    const fullPath = path.join(dir, entry.name);
    const info = await stat(/*turbopackIgnore: true*/ fullPath);
    result.push({
      name: entry.name,
      createdAt: DateWrapper.fromDate(info.mtime).asSqlDate().replace("T", " "),
      size: Number(info.size),
    });
  }
  result.sort((a, b) => (a.createdAt < b.createdAt ? 1 : -1));
  return result;
}

export function getPatientImagePath(
  patientId: number,
  fileName: string,
): string {
  return patientPaperScanPath(patientId, fileName);
}

export async function deletePatientImage(
  patientId: number,
  fileName: string,
): Promise<void> {
  const filePath = patientPaperScanPath(patientId, fileName);
  await unlink(/*turbopackIgnore: true*/ filePath);
}

export async function savePatientImage(
  patientId: number,
  fileName: string,
  content: ArrayBuffer,
): Promise<void> {
  const dir = patientPaperScanDir(patientId);
  await mkdir(/*turbopackIgnore: true*/ dir, { recursive: true, mode: 0o744 });
  const filePath = patientPaperScanPath(patientId, fileName);
  await writeFile(/*turbopackIgnore: true*/ filePath, Buffer.from(content), { mode: 0o640 });
}

export async function renamePatientImage(
  patientId: number,
  src: string,
  dst: string,
): Promise<void> {
  const srcPath = patientPaperScanPath(patientId, src);
  const dstPath = patientPaperScanPath(patientId, dst);
  await rename(/*turbopackIgnore: true*/ srcPath, dstPath);
}

export async function deletePortalTmpFile(fileName: string): Promise<void> {
  const filePath = portalTmpPath(fileName);
  await unlink(/*turbopackIgnore: true*/ filePath);
}

export async function decodeBase64ToFile(
  fileName: string,
  bodyBase64: string,
): Promise<void> {
  const decoded = Buffer.from(bodyBase64, "base64");
  const filePath = portalTmpPath(fileName);
  await writeFile(/*turbopackIgnore: true*/ filePath, decoded, { mode: 0o440 });
}

export async function getShinryouKensa(): Promise<Record<string, string[]>> {
  const srcPath = path.join(requireDataDir(), "shinryou-kensa.yaml");
  const content = await readFile(/*turbopackIgnore: true*/ srcPath, "utf8");
  const parsed = YAML.parse(content);
  return (parsed ?? {}) as Record<string, string[]>;
}

export async function listDiseaseExample(): Promise<DiseaseExample[]> {
  const srcPath = path.join(requireConfigDir(), "disease-example.yml");
  const content = await readFile(/*turbopackIgnore: true*/ srcPath, "utf8");
  const parsed = (YAML.parse(content) ?? []) as Array<{
    byoumei?: string;
    "pre-adj-list"?: string[];
    "adj-list"?: string[];
  }>;

  const data = parsed.map((row) => ({
    byoumei: row.byoumei,
    preAdjList: row["pre-adj-list"] ?? [],
    postAdjList: row["adj-list"] ?? [],
  }));
  return diseaseExampleSchema.array().parse(data);
}
