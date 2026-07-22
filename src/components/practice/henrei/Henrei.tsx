"use client";

import { useRef, useState } from "react";
import type { Visit } from "@/lib/models/visit";
import { rezeptUnitToPatientUnit } from "@/lib/rezept/rezept-frame";
import { toaster } from "@/lib/toaster";
import {
  cvtVisitsToUnit,
  loadVisitsForPatient,
} from "../rezept/rezept-adapter";
import AppButton from "@/components/ui-app/AppButton";
import AppTextarea from "@/components/ui-app/AppTextarea";
import { cn } from "@/lib/utils";

type DiffOp = { type: "equal" | "insert" | "delete"; text: string };

// Simple line-level LCS diff
function lineDiff(oldText: string, newText: string): DiffOp[] {
  const oldLines = oldText.split("\n");
  const newLines = newText.split("\n");
  const m = oldLines.length;
  const n = newLines.length;

  // Build LCS table
  const lcs: number[][] = Array.from({ length: m + 1 }, () =>
    new Array(n + 1).fill(0)
  );
  for (let i = m - 1; i >= 0; i--) {
    for (let j = n - 1; j >= 0; j--) {
      if (oldLines[i] === newLines[j]) {
        lcs[i][j] = lcs[i + 1][j + 1] + 1;
      } else {
        lcs[i][j] = Math.max(lcs[i + 1][j], lcs[i][j + 1]);
      }
    }
  }

  // Walk the table to produce diff
  const ops: DiffOp[] = [];
  let i = 0,
    j = 0;
  while (i < m && j < n) {
    if (oldLines[i] === newLines[j]) {
      ops.push({ type: "equal", text: oldLines[i] });
      i++;
      j++;
    } else if (lcs[i + 1][j] >= lcs[i][j + 1]) {
      ops.push({ type: "delete", text: oldLines[i] });
      i++;
    } else {
      ops.push({ type: "insert", text: newLines[j] });
      j++;
    }
  }
  while (i < m) {
    ops.push({ type: "delete", text: oldLines[i++] });
  }
  while (j < n) {
    ops.push({ type: "insert", text: newLines[j++] });
  }
  return ops;
}

export default function Henrei() {
  const [shiharaiKikan, setShiharaiKikan] = useState<"shaho" | "kokuho">("shaho");
  const [henreiData, setHenreiData] = useState("");
  const [seikyuuFile, setSeikyuuFile] = useState("");
  const [henreiReason, setHenreiReason] = useState("");
  const [seikyuuData, setSeikyuuData] = useState("");
  const [seikyuuTail, setSeikyuuTail] = useState("");
  const [diffs, setDiffs] = useState<DiffOp[]>([]);
  const downloadHref = useRef<string | null>(null);
  const downloadName = useRef<string>("");
  const [hasDownload, setHasDownload] = useState(false);

  function doReset() {
    setHenreiData("");
    setSeikyuuFile("");
    setHenreiReason("");
    setSeikyuuData("");
    setSeikyuuTail("");
    setDiffs([]);
    if (downloadHref.current) {
      URL.revokeObjectURL(downloadHref.current);
      downloadHref.current = null;
    }
    setHasDownload(false);
  }

  function mkFileName(line: string): string {
    if (!line.startsWith("RE")) {
      throw new Error("Invalid Seikyuu first row ('RE' expected).");
    }
    const values = line.split(",");
    const ym = values[3];
    let name = values[4];
    name = name.replaceAll(" ", "");
    name = name.replaceAll("　", "");
    const patientId = values[13];
    return `henrei-${ym}-${name}-${patientId}.csv`;
  }

  function addToFileName(fileName: string, postfix: string): string {
    const i = fileName.lastIndexOf(".");
    if (i >= 0) {
      return fileName.substring(0, i) + postfix + fileName.substring(i);
    }
    return fileName + postfix;
  }

  function parseHenreiData(data: string): [string[], string[], string] {
    const rows = data.split(/\r?\n/).filter((s) => s !== "");
    const seikyuu: string[] = [];
    const tail: string[] = [];
    let reason = "";
    let isSeikyuu = true;
    for (const row of rows) {
      if (row.startsWith("HR")) {
        reason = row;
        isSeikyuu = false;
        continue;
      }
      (isSeikyuu ? seikyuu : tail).push(row);
    }
    return [seikyuu, tail, reason];
  }

  function doImport() {
    if (henreiData === "") return;
    const [seikyuu, tail, reason] = parseHenreiData(henreiData);
    setSeikyuuData(seikyuu.join("\n"));
    setSeikyuuTail(tail.join("\n"));
    setHenreiReason(reason);
    if (seikyuu.length > 0) {
      setSeikyuuFile(mkFileName(seikyuu[0]));
    }
  }

  function doCreate() {
    const seikyuuRows = seikyuuData.split(/\r?\n/);
    const tailRows = seikyuuTail.split(/\r?\n/);
    const fixedFileName = addToFileName(seikyuuFile, "-fixed");
    const text = [...seikyuuRows, ...tailRows].join("\r\n") + "\r\n";
    const file = new Blob([text], { type: "text/plain" });
    if (downloadHref.current) {
      URL.revokeObjectURL(downloadHref.current);
    }
    downloadHref.current = URL.createObjectURL(file);
    downloadName.current = fixedFileName;
    setHasDownload(true);
  }

  function parseSeikyuu(src: string): {
    year: number;
    month: number;
    patientId: number;
    serial: number;
    searchNumber: string;
  } {
    const lines = src.split(/\r?\n/);
    for (const line of lines) {
      if (line.startsWith("RE")) {
        const toks = line.split(",");
        const item = toks[3];
        return {
          year: parseInt(item.substring(0, 4)),
          month: parseInt(item.substring(4, 6)),
          patientId: parseInt(toks[13]),
          serial: parseInt(toks[1]),
          searchNumber: toks[18],
        };
      }
    }
    throw new Error("Cannot find RE record.");
  }

  async function doRecalc() {
    try {
      const { year, month, patientId, serial, searchNumber } = parseSeikyuu(seikyuuData);
      const { shaho, kokuho } = await loadVisitsForPatient(year, month, patientId);
      let visits: Visit[] = [];
      if (shaho.length === 1 && kokuho.length === 0) {
        visits = shaho[0];
      } else if (kokuho.length === 1 && shaho.length === 0) {
        visits = kokuho[0];
      } else {
        throw new Error("Cannot handle visits");
      }
      const unit = await cvtVisitsToUnit(visits);
      const patientUnit = rezeptUnitToPatientUnit(unit, year, month, { searchNumber });
      const rows = patientUnit.getRows(serial);
      setSeikyuuData(rows.join("\r\n") + "\r\n");
      toaster.create({
        title: "finished",
        type: "success",
        duration: 3000,
      });
    } catch (ex) {
      alert(String(ex));
    }
  }

  function doDiff() {
    const [oldRows] = parseHenreiData(henreiData);
    const oldText = oldRows.join("\n");
    const newText = seikyuuData.replaceAll(/\r?\n/g, "\n");
    setDiffs(lineDiff(oldText, newText));
  }

  return (
    <div>
      <div className="flex flex-col gap-3">
        <div className="flex items-center gap-3">
          <label>
            <input
              type="radio"
              name="shiharai-kikan"
              value="shaho"
              checked={shiharaiKikan === "shaho"}
              onChange={() => setShiharaiKikan("shaho")}
            />{" "}
            社保
          </label>
          <label>
            <input
              type="radio"
              name="shiharai-kikan"
              value="kokuho"
              checked={shiharaiKikan === "kokuho"}
              onChange={() => setShiharaiKikan("kokuho")}
            />{" "}
            国保
          </label>
        </div>

        <div>
          <AppTextarea
            className="w-[80ch] h-[20ch] text-xs font-mono resize-y"
            value={henreiData}
            onChange={(e) => setHenreiData(e.target.value)}
          />
          <div className="mt-1">
            <AppButton size="sm" onClick={doImport}>
              取込
            </AppButton>
          </div>
        </div>

        {seikyuuFile && <div className="text-sm">{seikyuuFile}</div>}

        {henreiReason && (
          <div className="border border-gray-400 rounded-md p-2 max-w-[70ch]">
            <div className="text-sm font-mono">{henreiReason}</div>
          </div>
        )}

        <div>
          <AppTextarea
            className="w-[80ch] h-[20ch] text-xs font-mono resize-y"
            value={seikyuuData}
            onChange={(e) => setSeikyuuData(e.target.value)}
          />
          <pre className="w-[80ch] overflow-x-auto text-xs font-mono mt-1">
            {seikyuuTail}
          </pre>
          <div className="flex items-center gap-2 mt-1">
            <AppButton size="sm" onClick={() => void doRecalc()}>
              再計算
            </AppButton>
            <AppButton size="sm" variant="outline" onClick={doDiff}>
              差分
            </AppButton>
            <AppButton size="sm" variant="outline" onClick={doCreate}>
              作成
            </AppButton>
          </div>
        </div>

        {diffs.length > 0 && (
          <div className="border rounded-md p-2 max-w-[80ch] font-mono text-xs">
            {diffs.map((d, i) => (
              <div
                key={i}
                className={cn(
                  "block",
                  d.type !== "equal" ? "font-bold" : "font-normal",
                  d.type === "insert"
                    ? "text-[#2b6cb0] bg-[#ebf8ff]"
                    : d.type === "delete"
                      ? "text-[#c53030] bg-[#fff5f5]"
                      : "text-[#4a5568]"
                )}
              >
                {d.type === "insert" ? "+ " : d.type === "delete" ? "- " : "  "}
                {d.text || " "}
              </div>
            ))}
          </div>
        )}

        {hasDownload && downloadHref.current && (
          <div>
            <a
              href={downloadHref.current}
              download={downloadName.current}
              style={{ color: "#2b6cb0", textDecoration: "underline" }}
            >
              Download ({downloadName.current})
            </a>
          </div>
        )}

        <div>
          <AppButton size="sm" variant="outline" onClick={doReset}>
            リセット
          </AppButton>
        </div>
      </div>
    </div>
  );
}
