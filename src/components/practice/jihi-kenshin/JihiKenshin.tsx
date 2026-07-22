"use client";

import { useEffect, useState } from "react";
import { getClinicInfo } from "@/lib/api";
import type { Patient } from "@/lib/models/patient";
import { DateWrapper } from "@/lib/date-wrapper";
import type { Op } from "@/lib/drawer/compiler/op";
import type { CompositeItem } from "@/lib/drawer/compiler/compiler";
import * as c from "@/lib/drawer/compiler/compiler";
import * as b from "@/lib/drawer/compiler/box";
import type { Box as DrawerBox } from "@/lib/drawer/compiler/box";
import type { DrawerContext } from "@/lib/drawer/compiler/context";
import { A4 } from "@/lib/drawer/compiler/paper-size";
import DrawerDialog from "@/lib/drawer/DrawerDialog";
import SelectPatientBySearchDialog from "@/components/practice/exam/SelectPatientBySearchDialog";
import { createJihiKenshinCompiler } from "./jihi-kenshin-compiler";
import { encodeUrineResult } from "./urine-exam";
import { hasCompTmpl, parseCompTmpl } from "./composite-template";
import AppButton from "@/components/ui-app/AppButton";
import AppInput from "@/components/ui-app/AppInput";
import AppLink from "@/components/ui-app/AppLink";
import AppTextarea from "@/components/ui-app/AppTextarea";
import AppDialog from "@/components/ui-app/AppDialog";

const defaultKensaLabels = [
  "赤血球数", "血色素量", "ヘマトクリット",
  "GOT", "GPT", "γGTP",
  "クレアチニン", "血糖値", "HbA1c",
];

const urineOptions = ["", "-", "+/-", "+", "++", "+++", "++++"];

const selectCls = "h-8 border border-gray-500 rounded-md px-1 text-sm bg-white";

export default function JihiKenshin() {
  const [name, setName] = useState("");
  const [birthdate, setBirthdate] = useState("");
  const [sex, setSex] = useState("男性");
  const [address, setAddress] = useState("");
  const [height, setHeight] = useState("");
  const [weight, setWeight] = useState("");
  const [physicalExam, setPhysicalExam] = useState("異常なし");
  const [visualAcuityLeft, setVisualAcuityLeft] = useState("");
  const [visualAcuityLeftCorrected, setVisualAcuityLeftCorrected] = useState("");
  const [visualAcuityRight, setVisualAcuityRight] = useState("");
  const [visualAcuityRightCorrected, setVisualAcuityRightCorrected] = useState("");
  const [hearingExamConducted, setHearingExamConducted] = useState("未実施");
  const [hearingLeft1000Loss, setHearingLeft1000Loss] = useState("なし");
  const [hearingLeft4000Loss, setHearingLeft4000Loss] = useState("なし");
  const [hearingRight1000Loss, setHearingRight1000Loss] = useState("なし");
  const [hearingRight4000Loss, setHearingRight4000Loss] = useState("なし");
  const [bloodPressure, setBloodPressure] = useState("");
  const [shindenzu, setShindenzu] = useState("");
  const [kioureki, setKioureki] = useState("");
  const [xp, setXp] = useState("");
  const [xpConductedDate, setXpConductedDate] = useState("");
  const [kensaLabels, setKensaLabels] = useState<string[]>([...defaultKensaLabels]);
  const [kensaValues, setKensaValues] = useState<string[]>(Array(9).fill(""));
  const [urineProtein, setUrineProtein] = useState("");
  const [urineBlood, setUrineBlood] = useState("");
  const [urineGlucose, setUrineGlucose] = useState("");
  const [tokkijikou, setTokkijikou] = useState("");
  const [issueDate, setIssueDate] = useState("");
  const [address1, setAddress1] = useState("");
  const [address2, setAddress2] = useState("");
  const [clinicName, setClinicName] = useState("");
  const [doctorName, setDoctorName] = useState("");
  const [showPatientSearch, setShowPatientSearch] = useState(false);
  const [showDataInput, setShowDataInput] = useState(false);
  const [printOps, setPrintOps] = useState<Op[] | null>(null);

  useEffect(() => {
    applyClinicInfo();
    setIssueDate(DateWrapper.from(new Date()).format1());
  }, []);

  async function applyClinicInfo() {
    const ci = await getClinicInfo();
    setAddress1(`${ci.postalCode} ${ci.address}`);
    setAddress2(`TEL ${ci.tel} FAX ${ci.fax}`);
    setClinicName(ci.name);
    setDoctorName(ci.doctorName);
  }

  function handleSelectPatient(p: Patient) {
    setShowPatientSearch(false);
    setName(`${p.lastName}${p.firstName}`);
    const bd = DateWrapper.from(p.birthday);
    setBirthdate(bd.format1());
    setAddress(p.address);
    setSex(p.sex === "M" ? "男性" : "女性");
  }

  function setLaboExam(
    labName: string,
    value: string,
    unit: string,
    collect: string[],
  ) {
    const i = kensaLabels.findIndex((e) => e === labName);
    const s = `${value} ${unit}`;
    if (i >= 0) {
      setKensaValues((prev) => {
        const next = [...prev];
        next[i] = s;
        return next;
      });
    } else {
      collect.push(labName + " " + s);
    }
  }

  function reorderCollection(collect: string[]): string[] {
    let mark: number | undefined = undefined;
    const result: string[] = [];
    let tg: string | undefined;
    let ldl: string | undefined;
    let hdl: string | undefined;
    collect.forEach((line, index) => {
      if (
        mark === undefined &&
        (line.startsWith("中性脂肪") ||
          line.startsWith("LDLコレステロール") ||
          line.startsWith("HDLコレステロール"))
      ) {
        mark = index;
      }
      if (line.startsWith("中性脂肪")) {
        tg = line;
      } else if (line.startsWith("LDLコレステロール")) {
        ldl = line;
      } else if (line.startsWith("HDLコレステロール")) {
        hdl = line;
      } else {
        result.push(line);
      }
    });
    if (mark != undefined) {
      const lines = [ldl, hdl, tg].filter((l): l is string => l !== undefined);
      result.splice(mark, 0, ...lines);
    }
    return result;
  }

  function handleData(t: string): void {
    const collect: string[] = [];
    for (const line of t.split(/\r?\n/)) {
      let m = /^HT\s+([\d.]+)/.exec(line);
      if (m) { setHeight(m[1]); continue; }
      m = /^BW\s+([\d.]+)/.exec(line);
      if (m) { setWeight(m[1]); continue; }
      m = /^BP\s+([\d/]+)/.exec(line);
      if (m) { setBloodPressure(`${m[1]} mmHg`); continue; }
      m = /^BMI\s+([\d.]+)/.exec(line);
      if (m) { setLaboExam("BMI", m[1], "", collect); continue; }
      m = /^[Ww]aist\s+([\d.]+)/.exec(line);
      if (m) { setLaboExam("腹囲", m[1], "cm", collect); continue; }
      m = /^(?:心電図|EKG|ＥＫＧ)[:：\s]+(.+)/.exec(line);
      if (m) { setShindenzu(m[1]); continue; }
      m = /^(?:胸部Ｘ線|Ｘ線|Xp|Ｘｐ)[:：\s]+(.+)/.exec(line);
      if (m) { setXp(m[1]); continue; }
      m = /^(?:既往歴)[:：\s]+(.+)/.exec(line);
      if (m) { setKioureki(m[1]); continue; }
      m = /^白血球数\s+([\d.]+)/.exec(line);
      if (m) { setLaboExam("白血球数", m[1], "/μL", collect); }
      m = /^赤血球数\s+([\d.]+)/.exec(line);
      if (m) { setLaboExam("赤血球数", m[1], "[[ten_thousand_per_ul]]", collect); }
      m = /^ﾍﾓｸﾞﾛﾋﾞﾝ\s+([\d.]+)/.exec(line);
      if (m) { setLaboExam("血色素量", m[1], "g/dL", collect); }
      m = /^ﾍﾏﾄｸﾘｯﾄ\s+([\d.]+)/.exec(line);
      if (m) { setLaboExam("ヘマトクリット", m[1], "%", collect); }
      m = /^血小板数\s+([\d.]+)/.exec(line);
      if (m) { setLaboExam("血小板数", m[1], "[[ten_thousand_per_ul]]", collect); }
      m = /^AST\(GOT\)\s+([\d.]+)/.exec(line);
      if (m) { setLaboExam("GOT", m[1], "U/L", collect); }
      m = /^ALT\(GPT\)\s+([\d.]+)/.exec(line);
      if (m) { setLaboExam("GPT", m[1], "U/L", collect); }
      m = /^γ-GT\s+([\d.]+)/.exec(line);
      if (m) { setLaboExam("γGTP", m[1], "U/L", collect); }
      m = /^ｸﾚｱﾁﾆﾝ\s+([\d.]+)/.exec(line);
      if (m) { setLaboExam("クレアチニン", m[1], "mg/dL", collect); }
      m = /^ｸﾞﾙｺｰｽ\s+([\d.]+)/.exec(line);
      if (m) { setLaboExam("血糖値", m[1], "mg/dL", collect); }
      m = /^HbA1c\/NGSP\s+([\d.]+)/.exec(line);
      if (m) { setLaboExam("HbA1c", m[1], "%", collect); }
      m = /^尿酸\s+([\d.]+)/.exec(line);
      if (m) { setLaboExam("尿酸", m[1], "mg/dL", collect); }
      m = /^LDLｺﾚｽﾃﾛｰﾙ\s+([\d.]+)/.exec(line);
      if (m) { setLaboExam("LDLコレステロール", m[1], "mg/dL", collect); }
      m = /^HDLｺﾚｽﾃﾛｰﾙ\s+([\d.]+)/.exec(line);
      if (m) { setLaboExam("HDLコレステロール", m[1], "mg/dL", collect); }
      m = /^TG\(中性脂肪\)\s+([\d.]+)/.exec(line);
      if (m) { setLaboExam("中性脂肪", m[1], "mg/dL", collect); }
      m = /^尿蛋白定性 \（(.+)\）/.exec(line);
      if (m) { setUrineProtein(encodeUrineResult(m[1])); }
      m = /^尿潜血反応 \（(.+)\）/.exec(line);
      if (m) { setUrineBlood(encodeUrineResult(m[1])); }
      m = /^尿糖定性 \（(.+)\）/.exec(line);
      if (m) { setUrineGlucose(encodeUrineResult(m[1])); }
    }
    const reordered = reorderCollection(collect);
    setTokkijikou((prev) => {
      const base = prev && !prev.endsWith("\n") ? prev + "\n" : prev;
      return base + reordered.join("\n");
    });
  }

  function rewriteComp(key: string): CompositeItem[] {
    if (key === "ten_thousand_per_ul") {
      return [
        { kind: "text", text: "x10" },
        { kind: "text-by-font", text: "4", fontName: "small-entry", dy: -1.2 },
        { kind: "gap", width: 1.0 },
        { kind: "text", text: "/μL" },
      ];
    }
    throw new Error(`Unknown composite template key: ${key}`);
  }

  function set(
    ctx: DrawerContext,
    markName: string,
    value: string | CompositeItem[],
  ): void {
    const box = b.modify(c.getMark(ctx, markName).box, b.shrinkHoriz(2, 0));
    if (typeof value === "string") {
      c.drawText(ctx, value, box, "left", "center");
    } else {
      c.drawComposite(ctx, box, value);
    }
  }

  function renderUrineExam(ctx: DrawerContext, box: DrawerBox, value: string): void {
    switch (value) {
      case "": break;
      case "-":
        c.drawText(ctx, "－", b.modify(box, b.shift(1, 0)), "center", "center", { dy: -0.5 });
        break;
      case "+/-":
        c.drawText(ctx, "±", box, "center", "center", { dy: -0.5 });
        break;
      case "+":
        c.drawText(ctx, "＋", box, "center", "center", { dy: -0.2 });
        break;
      case "2+":
        c.drawText(ctx, "2＋", box, "center", "center", { dy: -0.2 });
        break;
      case "3+":
        c.drawText(ctx, "3＋", box, "center", "center", { dy: -0.2 });
        break;
      case "4+":
        c.drawText(ctx, "4＋", box, "center", "center", { dy: -0.2 });
        break;
      default:
        c.drawText(ctx, value, box, "center", "center");
        break;
    }
  }

  function renderTokkijikou(ctx: DrawerContext, box: DrawerBox, value: string): void {
    const r = b.modify(box, b.inset(1, 1, 2, 1));
    const lines = value.split(/\r?\n/);
    c.drawTextTmpls(ctx, lines, r, rewriteComp, { leading: 1 });
  }

  function diagonal(ctx: DrawerContext, box: DrawerBox) {
    c.line(ctx, b.leftBottom(box), b.rightTop(box));
  }

  function doDisplay() {
    const ctx = createJihiKenshinCompiler();
    c.setFont(ctx, "entry");
    set(ctx, "氏名", name);
    if (birthdate) {
      set(ctx, "生年月日", birthdate);
    }
    set(ctx, "性別", sex);
    set(ctx, "住所", address);
    set(ctx, "身長", height || [
      { kind: "gap", width: 18 },
      { kind: "text", text: " cm" },
    ]);
    set(ctx, "体重", weight || [
      { kind: "gap", width: 18 },
      { kind: "text", text: " kg" },
    ]);
    set(ctx, "診察", physicalExam);
    const hasNoVisual =
      !visualAcuityLeft.trim() && !visualAcuityLeftCorrected.trim() &&
      !visualAcuityRight.trim() && !visualAcuityRightCorrected.trim();
    if (hasNoVisual) {
      diagonal(ctx, c.getMark(ctx, "視力").box);
    } else {
      const lts: CompositeItem[] = [
        { kind: "text", text: "左" },
        { kind: "gap", width: 1 },
        visualAcuityLeft
          ? { kind: "text", text: visualAcuityLeft }
          : { kind: "gap", width: 8 },
      ];
      if (visualAcuityLeftCorrected) {
        lts.push(
          { kind: "gap", width: 1 },
          { kind: "text", text: `(${visualAcuityLeftCorrected})` },
        );
      }
      set(ctx, "視力左", lts);
      const rts: CompositeItem[] = [
        { kind: "text", text: "右" },
        { kind: "gap", width: 1 },
        visualAcuityRight
          ? { kind: "text", text: visualAcuityRight }
          : { kind: "gap", width: 8 },
      ];
      if (visualAcuityRightCorrected) {
        rts.push(
          { kind: "gap", width: 1 },
          { kind: "text", text: `(${visualAcuityRightCorrected})` },
        );
      }
      set(ctx, "視力右", rts);
    }
    if (hearingExamConducted === "実施") {
      const bb = c.getMark(ctx, "聴力").box;
      const [left, right] = b.splitToColumns(bb, b.evenSplitter(2));
      const fontSize = c.currentFontSize(ctx);
      b.withSplitColumns(
        b.modify(left, b.shrinkHoriz(1, 0)),
        b.splitAt(fontSize + 0.5),
        ([c1, c2]) => {
          c.drawText(ctx, "左", c1, "left", "center");
          b.withSplitRows(c2, b.evenSplitter(2), ([top, bottom]) => {
            const saveFont = c.getCurrentFont(ctx);
            c.setFont(ctx, "small-entry");
            c.drawText(ctx, "4000Hz 所見" + hearingLeft4000Loss, top, "left", "center");
            c.drawText(ctx, "1000Hz 所見" + hearingLeft1000Loss, bottom, "left", "center");
            c.setFont(ctx, saveFont);
          });
        },
      );
      b.withSplitColumns(
        b.modify(right, b.shrinkHoriz(1, 0)),
        b.splitAt(fontSize + 0.5),
        ([c1, c2]) => {
          c.drawText(ctx, "右", c1, "left", "center");
          b.withSplitRows(c2, b.evenSplitter(2), ([top, bottom]) => {
            const saveFont = c.getCurrentFont(ctx);
            c.setFont(ctx, "small-entry");
            c.drawText(ctx, "4000Hz 所見" + hearingRight4000Loss, top, "left", "center");
            c.drawText(ctx, "1000Hz 所見" + hearingRight1000Loss, bottom, "left", "center");
            c.setFont(ctx, saveFont);
          });
        },
      );
    } else {
      diagonal(ctx, c.getMark(ctx, "聴力").box);
    }
    set(ctx, "血圧", bloodPressure);
    set(ctx, "心電図", shindenzu);
    c.paragraph(ctx, kioureki, c.getMark(ctx, "既往歴", b.inset(1, 0, 2, 0)).box);
    c.paragraph(ctx, xp, c.getMark(ctx, "Ｘ線", b.inset(1, 0, 2, 0)).box);
    if (xpConductedDate) {
      set(ctx, "Ｘ線撮影日", xpConductedDate);
    }
    [...Array(9).keys()].forEach((i) => {
      set(ctx, `血液検査名${i + 1}`, kensaLabels[i]);
      const [value, unit] = kensaValues[i].split(/\s+/);
      if (value) {
        b.withSplitColumns(
          c.getMark(ctx, `血液検査結果${i + 1}`).box,
          b.splitAt(18),
          ([leftCol, rightCol]) => {
            c.drawText(ctx, value, leftCol, "right", "center");
            const unitBox = b.modify(rightCol, b.shrinkHoriz(1, 0));
            if (unit && hasCompTmpl(unit)) {
              c.drawComposite(ctx, unitBox, parseCompTmpl(unit, rewriteComp));
            } else if (unit) {
              c.drawText(ctx, unit, unitBox, "left", "center");
            }
          },
        );
      } else {
        const bb = c.getMark(ctx, `血液検査結果${i + 1}`).box;
        c.line(ctx, b.leftBottom(bb), b.rightTop(bb));
      }
    });
    const prevFont = c.getCurrentFont(ctx);
    renderUrineExam(ctx, c.getMark(ctx, "尿蛋白").box, urineProtein);
    renderUrineExam(ctx, c.getMark(ctx, "尿潜血").box, urineBlood);
    renderUrineExam(ctx, c.getMark(ctx, "尿糖").box, urineGlucose);
    renderTokkijikou(ctx, c.getMark(ctx, "その他特記事項").box, tokkijikou);
    c.setFont(ctx, prevFont);
    if (issueDate) set(ctx, "発行日", issueDate);
    set(ctx, "住所1", address1);
    set(ctx, "住所2", address2);
    set(ctx, "クリニック名", clinicName);
    c.withFont(ctx, "large-entry", () => set(ctx, "医師名", doctorName));

    setPrintOps(c.getOps(ctx));
  }

  function updateKensaLabel(i: number, v: string) {
    setKensaLabels((prev) => { const n = [...prev]; n[i] = v; return n; });
  }

  function updateKensaValue(i: number, v: string) {
    setKensaValues((prev) => { const n = [...prev]; n[i] = v; return n; });
  }

  return (
    <div>
      <div className="flex flex-wrap gap-4">
        {/* Left column */}
        <div className="max-w-[500px]">
          <div className="flex flex-col gap-3">
            <div className="flex items-center gap-2">
              <div className="font-bold text-sm">患者情報</div>
              <AppLink className="text-xs" href="#" onClick={(e) => { e.preventDefault(); setShowPatientSearch(true); }}>
                取り込み
              </AppLink>
            </div>
            <div className="grid grid-cols-[auto_1fr] gap-1 items-center max-w-[400px]">
              <div className="text-sm">氏名</div>
              <AppInput size="sm" value={name} onChange={(e) => setName(e.target.value)} />
              <div className="text-sm">生年月日</div>
              <AppInput size="sm" value={birthdate} onChange={(e) => setBirthdate(e.target.value)} />
              <div className="text-sm">住所</div>
              <AppInput size="sm" value={address} onChange={(e) => setAddress(e.target.value)} />
              <div className="text-sm">性別</div>
              <div className="flex items-center gap-3">
                <label><input type="radio" name="sex" value="男性" checked={sex === "男性"} onChange={() => setSex("男性")} /> 男</label>
                <label><input type="radio" name="sex" value="女性" checked={sex === "女性"} onChange={() => setSex("女性")} /> 女</label>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <div className="font-bold text-sm">身体所見等</div>
              <AppLink className="text-xs" href="#" onClick={(e) => { e.preventDefault(); setShowDataInput(true); }}>
                取り込み
              </AppLink>
            </div>
            <div className="grid grid-cols-[auto_1fr] gap-1 items-center max-w-[400px]">
              <div className="text-sm">身長</div>
              <div className="flex items-center gap-2"><AppInput size="sm" className="max-w-[5em]" value={height} onChange={(e) => setHeight(e.target.value)} /><span className="text-sm">cm</span></div>
              <div className="text-sm">体重</div>
              <div className="flex items-center gap-2"><AppInput size="sm" className="max-w-[5em]" value={weight} onChange={(e) => setWeight(e.target.value)} /><span className="text-sm">kg</span></div>
              <div className="text-sm">診察</div>
              <AppInput size="sm" className="max-w-[8em]" value={physicalExam} onChange={(e) => setPhysicalExam(e.target.value)} />
              <div className="text-sm">視力</div>
              <div>
                <div className="flex items-center gap-2 mb-1">
                  <span className="text-xs">左</span>
                  <AppInput size="sm" className="max-w-[3em]" value={visualAcuityLeft} onChange={(e) => setVisualAcuityLeft(e.target.value)} />
                  <span className="text-xs">(</span>
                  <AppInput size="sm" className="max-w-[3em]" value={visualAcuityLeftCorrected} onChange={(e) => setVisualAcuityLeftCorrected(e.target.value)} />
                  <span className="text-xs">)</span>
                </div>
                <div className="flex items-center gap-2">
                  <span className="text-xs">右</span>
                  <AppInput size="sm" className="max-w-[3em]" value={visualAcuityRight} onChange={(e) => setVisualAcuityRight(e.target.value)} />
                  <span className="text-xs">(</span>
                  <AppInput size="sm" className="max-w-[3em]" value={visualAcuityRightCorrected} onChange={(e) => setVisualAcuityRightCorrected(e.target.value)} />
                  <span className="text-xs">)</span>
                </div>
              </div>
              <div className="text-sm">聴力</div>
              <div>
                <div className="flex items-center gap-3 mb-1">
                  <label><input type="radio" name="hearing" value="実施" checked={hearingExamConducted === "実施"} onChange={() => setHearingExamConducted("実施")} /> 実施</label>
                  <label><input type="radio" name="hearing" value="未実施" checked={hearingExamConducted === "未実施"} onChange={() => setHearingExamConducted("未実施")} /> 未実施</label>
                </div>
                {hearingExamConducted === "実施" && (
                  <div className="flex flex-col text-xs">
                    <div className="flex items-center gap-2">
                      <span>左 4000Hz 所見</span>
                      <select className={`${selectCls} max-w-[5em]`} value={hearingLeft4000Loss} onChange={(e) => setHearingLeft4000Loss(e.target.value)}>
                        <option>なし</option><option>あり</option>
                      </select>
                    </div>
                    <div className="flex items-center gap-2">
                      <span>　 1000Hz 所見</span>
                      <select className={`${selectCls} max-w-[5em]`} value={hearingLeft1000Loss} onChange={(e) => setHearingLeft1000Loss(e.target.value)}>
                        <option>なし</option><option>あり</option>
                      </select>
                    </div>
                    <div className="flex items-center gap-2">
                      <span>右 4000Hz 所見</span>
                      <select className={`${selectCls} max-w-[5em]`} value={hearingRight4000Loss} onChange={(e) => setHearingRight4000Loss(e.target.value)}>
                        <option>なし</option><option>あり</option>
                      </select>
                    </div>
                    <div className="flex items-center gap-2">
                      <span>　 1000Hz 所見</span>
                      <select className={`${selectCls} max-w-[5em]`} value={hearingRight1000Loss} onChange={(e) => setHearingRight1000Loss(e.target.value)}>
                        <option>なし</option><option>あり</option>
                      </select>
                    </div>
                  </div>
                )}
              </div>
              <div className="text-sm">血圧</div>
              <AppInput size="sm" value={bloodPressure} onChange={(e) => setBloodPressure(e.target.value)} />
              <div className="text-sm">心電図</div>
              <AppInput size="sm" value={shindenzu} onChange={(e) => setShindenzu(e.target.value)} />
              <div className="text-sm">既往歴</div>
              <AppInput size="sm" value={kioureki} onChange={(e) => setKioureki(e.target.value)} />
              <div className="text-sm">Ｘ線</div>
              <AppInput size="sm" value={xp} onChange={(e) => setXp(e.target.value)} />
              <div className="text-sm">Ｘ線撮影日</div>
              <AppInput size="sm" value={xpConductedDate} onChange={(e) => setXpConductedDate(e.target.value)} />
            </div>

            <div className="flex items-center gap-2">
              <div className="font-bold text-sm">その他</div>
              <AppLink className="text-xs" href="#" onClick={(e) => { e.preventDefault(); void applyClinicInfo(); }}>
                取り込み
              </AppLink>
            </div>
            <div className="grid grid-cols-[auto_1fr] gap-1 items-center max-w-[400px]">
              <div className="text-sm">発行日</div>
              <AppInput size="sm" value={issueDate} onChange={(e) => setIssueDate(e.target.value)} />
              <div className="text-sm">住所1</div>
              <AppInput size="sm" value={address1} onChange={(e) => setAddress1(e.target.value)} />
              <div className="text-sm">住所2</div>
              <AppInput size="sm" value={address2} onChange={(e) => setAddress2(e.target.value)} />
              <div className="text-sm">クリニック名</div>
              <AppInput size="sm" value={clinicName} onChange={(e) => setClinicName(e.target.value)} />
              <div className="text-sm">医師名</div>
              <AppInput size="sm" value={doctorName} onChange={(e) => setDoctorName(e.target.value)} />
            </div>
          </div>
        </div>

        {/* Right column */}
        <div className="max-w-[500px]">
          <div className="flex flex-col gap-3">
            <div className="flex items-center gap-2">
              <div className="font-bold text-sm">検査結果</div>
              <AppLink className="text-xs" href="#" onClick={(e) => { e.preventDefault(); setShowDataInput(true); }}>
                取り込み
              </AppLink>
            </div>
            <div className="grid grid-cols-[auto_1fr] gap-1 items-start max-w-[460px]">
              {[...Array(9).keys()].map((i) => (
                <div key={i} className="col-span-full">
                  <div className="flex items-center gap-1 mb-1">
                    <span className="text-xs min-w-[5em]">血液検査{i + 1}</span>
                    <span className="text-xs">名前</span>
                    <AppInput size="sm" className="max-w-[8em]" value={kensaLabels[i]} onChange={(e) => updateKensaLabel(i, e.target.value)} />
                    <span className="text-xs">結果</span>
                    <AppInput size="sm" className="max-w-[10em]" value={kensaValues[i]} onChange={(e) => updateKensaValue(i, e.target.value)} />
                  </div>
                </div>
              ))}
              <div className="text-sm">尿蛋白</div>
              <select className={`${selectCls} max-w-[6em]`} value={urineProtein} onChange={(e) => setUrineProtein(e.target.value)}>
                {urineOptions.map((o) => <option key={o} value={o}>{o || "　"}</option>)}
              </select>
              <div className="text-sm">尿潜血</div>
              <select className={`${selectCls} max-w-[6em]`} value={urineBlood} onChange={(e) => setUrineBlood(e.target.value)}>
                {urineOptions.map((o) => <option key={o} value={o}>{o || "　"}</option>)}
              </select>
              <div className="text-sm">尿糖</div>
              <select className={`${selectCls} max-w-[6em]`} value={urineGlucose} onChange={(e) => setUrineGlucose(e.target.value)}>
                {urineOptions.map((o) => <option key={o} value={o}>{o || "　"}</option>)}
              </select>
              <div className="text-sm">特記事項</div>
              <AppTextarea size="sm" className="h-[140px] resize-y" value={tokkijikou} onChange={(e) => setTokkijikou(e.target.value)} />
            </div>
          </div>
        </div>
      </div>

      <div className="mt-3">
        <AppButton size="sm" onClick={doDisplay}>表示</AppButton>
      </div>

      {showPatientSearch && (
        <SelectPatientBySearchDialog
          isOpen={true}
          onClose={() => setShowPatientSearch(false)}
          onSelect={handleSelectPatient}
        />
      )}

      {showDataInput && (
        <DataInputDialog
          onEnter={(t) => { handleData(t); setShowDataInput(false); }}
          onCancel={() => setShowDataInput(false)}
        />
      )}

      {printOps && (
        <DrawerDialog
          isOpen={true}
          ops={printOps}
          width={A4.width}
          height={A4.height}
          scale={2}
          title="自費健診印刷"
          onClose={() => setPrintOps(null)}
        />
      )}
    </div>
  );
}

function DataInputDialog({
  onEnter,
  onCancel,
}: {
  onEnter: (text: string) => void;
  onCancel: () => void;
}) {
  const [text, setText] = useState("");
  return (
    <AppDialog
      open={true}
      onClose={onCancel}
      title="検査データ入力"
      className="w-auto max-w-none"
      footer={
        <>
          <AppButton size="sm" onClick={() => onEnter(text)}>入力</AppButton>
          <AppButton size="sm" variant="outline" onClick={onCancel}>キャンセル</AppButton>
        </>
      }
    >
      <AppTextarea
        size="sm"
        className="w-[400px] h-[600px] font-mono"
        value={text}
        onChange={(e) => setText(e.target.value)}
      />
    </AppDialog>
  );
}
