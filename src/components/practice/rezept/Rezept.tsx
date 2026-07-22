"use client";

import { useEffect, useState } from "react";
import { getClinicInfo } from "@/lib/api";
import type { ClinicInfo } from "@/lib/models/clinic-info";
import type { Visit } from "@/lib/models/visit";
import {
  RezeptFrame,
  rezeptUnitToPatientUnit,
  type PatientUnit,
  type RezeptUnit,
} from "@/lib/rezept/rezept-frame";
import { cvtVisitsToUnit, loadVisits, loadVisitsForPatient } from "./rezept-adapter";
import AppButton from "@/components/ui-app/AppButton";
import AppInput from "@/components/ui-app/AppInput";
import AppTextarea from "@/components/ui-app/AppTextarea";

function defaultDate(): [number, number] {
  const today = new Date();
  const d = today.getDate();
  if (d < 12) {
    today.setMonth(today.getMonth() - 1);
  }
  return [today.getFullYear(), today.getMonth() + 1];
}

export default function Rezept() {
  const [[year, month], setYearMonth] = useState(defaultDate);
  const [clinicInfo, setClinicInfo] = useState<ClinicInfo | null>(null);
  const [shiharaiSelect, setShiharaiSelect] = useState<"shaho" | "kokuho">("shaho");
  const [henreiData, setHenreiData] = useState("");
  const [patientFilter, setPatientFilter] = useState("");
  const [preShow, setPreShow] = useState<string | null>(null);

  useEffect(() => {
    getClinicInfo().then(setClinicInfo);
  }, []);

  function parseHenreiData(): string[][] {
    const items: string[][] = [];
    let curr: string[] = [];
    function flush() {
      if (curr.length > 0) {
        items.push(curr);
        curr = [];
      }
    }
    for (const line of henreiData.split(/\r?\n/)) {
      if (line === "") continue;
      if (line.startsWith("RE")) flush();
      curr.push(line);
    }
    flush();
    return items;
  }

  function modifyHenreiSerial(serial: number, rows: string[]): string[] {
    return rows.map((row) => {
      if (row.startsWith("RE")) {
        const values = row.split(",");
        values[1] = serial.toString();
        return values.join(",");
      }
      return row;
    });
  }

  function henreiToPatientUnit(henrei: string[]): PatientUnit {
    let hokensha: string | undefined = undefined;
    const kouhiList: string[] = [];
    let souten = 0;
    for (const row of henrei) {
      if (row.startsWith("SI") || row.startsWith("IY") || row.startsWith("TO")) {
        const values = row.split(",");
        const tenValue = values[5];
        if (tenValue === "") continue;
        const ten = parseInt(tenValue);
        const count = parseInt(values[6]);
        souten += ten * count;
      } else if (row.startsWith("HO")) {
        hokensha = row;
      } else if (row.startsWith("KO")) {
        kouhiList.push(row);
      }
    }
    return {
      getRows(serial: number): string[] {
        return modifyHenreiSerial(serial, henrei);
      },
      hasHoken(): boolean {
        return hokensha !== undefined;
      },
      getKouhiListLength(): number {
        return kouhiList.length;
      },
      getSouten(): number {
        return souten;
      },
    };
  }

  async function createContent(): Promise<string> {
    if (!clinicInfo) {
      alert("ClinicInfoが取得できません。");
      return "";
    }
    let visitsMap: { shaho: Visit[][]; kokuho: Visit[][] };
    if (patientFilter !== "") {
      const patientId = parseInt(patientFilter);
      visitsMap = await loadVisitsForPatient(year, month, patientId);
    } else {
      visitsMap = await loadVisits(year, month);
    }
    const visitsList = visitsMap[shiharaiSelect];
    const units: RezeptUnit[] = await Promise.all(
      visitsList.map((visits) => cvtVisitsToUnit(visits))
    );
    const frame = new RezeptFrame(shiharaiSelect, year, month, clinicInfo);
    for (const unit of units) {
      const patientUnit = rezeptUnitToPatientUnit(
        unit,
        year,
        month,
        {},
        unit.paymentSetting
      );
      frame.add(patientUnit);
    }
    for (const unit of parseHenreiData()) {
      const patientUnit = henreiToPatientUnit(unit);
      frame.add(patientUnit);
    }
    frame.finish();
    return frame.output();
  }

  async function doStart() {
    setPreShow(await createContent());
  }

  async function doDownload() {
    const content = await createContent();
    const bytes = new TextEncoder().encode(content);
    const blob = new Blob([bytes]);
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.download = "RECEIPTC.UKE";
    a.href = url;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  }

  return (
    <div>
      <div className="flex flex-col gap-3">
        <div className="flex items-center gap-2 flex-wrap">
          <AppInput
            size="sm"
            className="max-w-[5em]"
            value={year}
            onChange={(e) => setYearMonth([parseInt(e.target.value) || year, month])}
          />
          <span className="text-sm">年</span>
          <AppInput
            size="sm"
            className="max-w-[3em]"
            value={month}
            onChange={(e) => setYearMonth([year, parseInt(e.target.value) || month])}
          />
          <span className="text-sm">月</span>
          <label>
            <input
              type="radio"
              name="shiharai"
              value="shaho"
              checked={shiharaiSelect === "shaho"}
              onChange={() => setShiharaiSelect("shaho")}
            />{" "}
            社保
          </label>
          <label>
            <input
              type="radio"
              name="shiharai"
              value="kokuho"
              checked={shiharaiSelect === "kokuho"}
              onChange={() => setShiharaiSelect("kokuho")}
            />{" "}
            国保
          </label>
          <AppButton size="sm" onClick={() => void doStart()}>
            開始
          </AppButton>
          <AppButton size="sm" variant="outline" onClick={() => void doDownload()}>
            ダウンロード
          </AppButton>
        </div>

        <div className="flex items-center gap-2">
          <span className="text-sm">Restrict</span>
          <AppInput
            size="sm"
            className="max-w-[8em]"
            placeholder="患者番号"
            value={patientFilter}
            onChange={(e) => setPatientFilter(e.target.value)}
          />
        </div>

        <div>
          <div className="text-sm mb-1">返戻</div>
          <AppTextarea
            size="sm"
            className="w-[60ch] h-[10ch]"
            value={henreiData}
            onChange={(e) => setHenreiData(e.target.value)}
          />
        </div>

        {preShow !== null && (
          <pre className="text-xs font-mono bg-gray-50 p-3 border rounded-md overflow-x-auto max-h-[600px] overflow-y-auto whitespace-pre-wrap">
            {preShow}
          </pre>
        )}
      </div>
    </div>
  );
}
