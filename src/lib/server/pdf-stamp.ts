import { readFile, writeFile, rename } from "fs/promises";
import path from "path";

import { PDFDocument, type PDFImage } from "pdf-lib";
import YAML from "yaml";

import {
  FileOperationError,
  requireConfigDir,
  requirePortalTmpDir,
} from "./file-service";

const MM_TO_PT = 72 / 25.4;

// Mirrors StampInfo in myclinic-go-server/pdf.go. A stamp is defined by a YAML
// file under `${configDir}/stamp-data/<stamp>.yml` referencing an image in the
// same directory. Positions are in millimetres from the page's bottom-left.
interface StampInfo {
  imageFile: string;
  scale: number;
  xPos: number; // mm
  yPos: number; // mm
  isImageCenterRelative: boolean;
}

function ensureSafeName(name: string): void {
  if (name.includes("/") || name.includes("\\")) {
    throw new FileOperationError("invalid stamp name");
  }
}

function stampDataDir(): string {
  return path.join(/*turbopackIgnore: true*/ requireConfigDir(), "stamp-data");
}

async function embedStampImage(
  doc: PDFDocument,
  imageFile: string,
  bytes: Buffer,
): Promise<PDFImage> {
  const lower = imageFile.toLowerCase();
  if (lower.endsWith(".png")) {
    return doc.embedPng(bytes);
  }
  if (lower.endsWith(".jpg") || lower.endsWith(".jpeg")) {
    return doc.embedJpg(bytes);
  }
  throw new FileOperationError(`unsupported stamp image type: ${imageFile}`);
}

// Insert "-stamp-tmp" before the extension, matching StampedFileName() in the
// Go server, so the stamped output is written to a scratch file before being
// renamed over the original.
function stampedTmpPath(srcPath: string): string {
  const dir = path.dirname(srcPath);
  const ext = path.extname(srcPath);
  const base = path.basename(srcPath, ext);
  return path.join(/*turbopackIgnore: true*/ dir, `${base}-stamp-tmp${ext}`);
}

/**
 * Overlays a named stamp (e.g. "receipt") onto a PDF already sitting in the
 * portal-tmp directory, writing the result back in place. Port of AddStamp() in
 * myclinic-go-server/pdf.go.
 */
export async function stampPdf(fileName: string, stamp: string): Promise<void> {
  ensureSafeName(fileName);
  ensureSafeName(stamp);

  const infoPath = path.join(/*turbopackIgnore: true*/ stampDataDir(), `${stamp}.yml`);
  const info = YAML.parse(await readFile(/*turbopackIgnore: true*/ infoPath, "utf8")) as StampInfo;

  ensureSafeName(info.imageFile);
  const imagePath = path.join(/*turbopackIgnore: true*/ stampDataDir(), info.imageFile);
  const imageBytes = await readFile(/*turbopackIgnore: true*/ imagePath);

  const srcPath = path.join(/*turbopackIgnore: true*/ requirePortalTmpDir(), fileName);
  const pdfDoc = await PDFDocument.load(await readFile(/*turbopackIgnore: true*/ srcPath));

  const image = await embedStampImage(pdfDoc, info.imageFile, imageBytes);

  // The Go server treats pixelDim * scale as points; the mm round-trip it does
  // cancels out, so the rendered size in points is simply pixelDim * scale.
  const imgW = image.width * info.scale;
  const imgH = image.height * info.scale;

  const xPosPt = info.xPos * MM_TO_PT;
  const yPosPt = info.yPos * MM_TO_PT;

  // gopdf uses a top-left origin and anchors images by their top-left corner;
  // pdf-lib uses a bottom-left origin anchored by the bottom-left corner. The
  // page height cancels in both branches, leaving these positions (in points).
  let x: number;
  let y: number;
  if (info.isImageCenterRelative) {
    x = xPosPt - imgW / 2;
    y = yPosPt - imgH / 2;
  } else {
    x = xPosPt;
    y = yPosPt - imgH;
  }

  const page = pdfDoc.getPage(0);
  page.drawImage(image, { x, y, width: imgW, height: imgH });

  const out = await pdfDoc.save();
  const tmpPath = stampedTmpPath(srcPath);
  await writeFile(/*turbopackIgnore: true*/ tmpPath, out);
  await rename(/*turbopackIgnore: true*/ tmpPath, srcPath);
}
