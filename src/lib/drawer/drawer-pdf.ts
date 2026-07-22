import { PDFDocument, PDFFont, PDFPage, rgb, LineCapStyle } from "pdf-lib";
import fontkit from "@pdf-lib/fontkit";
import type { Op } from "./compiler/op";

const MM_TO_PT = 72 / 25.4;

interface PageSize {
  width: number; // mm
  height: number; // mm
}

const PAGE_SIZES: Record<string, PageSize> = {
  A4: { width: 210, height: 297 },
  A5: { width: 148, height: 210 },
  A6: { width: 105, height: 148 },
  A6_Landscape: { width: 148, height: 105 },
};

interface DrawerFont {
  fontName: string;
  size: number;
  weight: number;
  italic: number;
}

interface DrawerPen {
  r: number;
  g: number;
  b: number;
  width: number;
  penStyle: number[];
}

export async function drawerToPdf(
  pages: Op[][],
  paperSize: string,
  fontData: { mincho: Uint8Array; gothic: Uint8Array }
): Promise<Uint8Array> {
  const size = PAGE_SIZES[paperSize];
  if (!size) {
    throw new Error(`Unknown paper size: ${paperSize}`);
  }

  const pageWidthPt = size.width * MM_TO_PT;
  const pageHeightPt = size.height * MM_TO_PT;

  const pdfDoc = await PDFDocument.create();
  pdfDoc.registerFontkit(fontkit);

  const minchoFont = await pdfDoc.embedFont(fontData.mincho, { subset: false });
  const gothicFont = await pdfDoc.embedFont(fontData.gothic, { subset: false });

  const fontLookup: Record<string, PDFFont> = {
    "MS Mincho": minchoFont,
    "MS Gothic": gothicFont,
  };

  for (const ops of pages) {
    const page = pdfDoc.addPage([pageWidthPt, pageHeightPt]);
    renderPage(page, ops, fontLookup, pageHeightPt);
  }

  return pdfDoc.save();
}

function renderPage(
  page: PDFPage,
  ops: Op[],
  fontLookup: Record<string, PDFFont>,
  pageHeightPt: number
): void {
  const fontMap: Record<string, DrawerFont> = {};
  const penMap: Record<string, DrawerPen> = {};

  let currentFont: DrawerFont | undefined;
  let currentPdfFont: PDFFont | undefined;
  let currentFontSizePt = 0;

  let penR = 0, penG = 0, penB = 0;
  let penWidthPt = MM_TO_PT * 0.1;
  let penDash: number[] = [];

  let textR = 0, textG = 0, textB = 0;

  let moveToX = 0;
  let moveToY = 0;

  function xPt(xMm: number): number {
    return xMm * MM_TO_PT;
  }

  function yPt(yMm: number): number {
    return pageHeightPt - yMm * MM_TO_PT;
  }

  for (const op of ops) {
    switch (op[0]) {
      case "move_to": {
        moveToX = op[1];
        moveToY = op[2];
        break;
      }

      case "line_to": {
        const x2 = op[1];
        const y2 = op[2];
        const drawOpts: Parameters<PDFPage["drawLine"]>[0] = {
          start: { x: xPt(moveToX), y: yPt(moveToY) },
          end: { x: xPt(x2), y: yPt(y2) },
          color: rgb(penR / 255, penG / 255, penB / 255),
          thickness: penWidthPt,
          lineCap: LineCapStyle.Butt,
        };
        if (penDash.length > 0) {
          drawOpts.dashArray = penDash;
        }
        page.drawLine(drawOpts);
        moveToX = x2;
        moveToY = y2;
        break;
      }

      case "create_font": {
        const [, name, fontName, size, weight, italic] = op;
        fontMap[name] = { fontName, size, weight, italic };
        break;
      }

      case "set_font": {
        const font = fontMap[op[1]];
        if (!font) {
          throw new Error(`Cannot find font: ${op[1]}`);
        }
        currentFont = font;
        currentPdfFont = fontLookup[font.fontName];
        if (!currentPdfFont) {
          throw new Error(`Unknown font name: ${font.fontName}`);
        }
        currentFontSizePt = font.size * MM_TO_PT;
        break;
      }

      case "set_text_color": {
        textR = op[1];
        textG = op[2];
        textB = op[3];
        break;
      }

      case "draw_chars": {
        if (!currentPdfFont || !currentFont) {
          throw new Error("No font set for draw_chars");
        }
        const [, chars, xs, ys] = op;
        const runes = [...chars];
        for (let i = 0; i < runes.length; i++) {
          page.drawText(runes[i], {
            x: xPt(xs[i]),
            y: yPt(ys[i]) - currentFontSizePt,
            font: currentPdfFont,
            size: currentFontSizePt,
            color: rgb(textR / 255, textG / 255, textB / 255),
          });
        }
        break;
      }

      case "create_pen": {
        const [, name, r, g, b, width, penStyle] = op;
        penMap[name] = { r, g, b, width, penStyle };
        break;
      }

      case "set_pen": {
        const pen = penMap[op[1]];
        if (!pen) {
          throw new Error(`Cannot find pen: ${op[1]}`);
        }
        penR = pen.r;
        penG = pen.g;
        penB = pen.b;
        penWidthPt = pen.width * MM_TO_PT;
        penDash = pen.penStyle.map((v) => v * MM_TO_PT);
        break;
      }

      case "circle": {
        const [, cx, cy, r] = op;
        const drawOpts: Parameters<PDFPage["drawEllipse"]>[0] = {
          x: xPt(cx),
          y: yPt(cy),
          xScale: r * MM_TO_PT,
          yScale: r * MM_TO_PT,
          borderColor: rgb(penR / 255, penG / 255, penB / 255),
          borderWidth: penWidthPt,
        };
        if (penDash.length > 0) {
          drawOpts.borderDashArray = penDash;
        }
        page.drawEllipse(drawOpts);
        break;
      }

      default: {
        console.error("Unknown drawer op:", op);
      }
    }
  }
}
