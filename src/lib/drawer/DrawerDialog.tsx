"use client";

import { useEffect, useState } from "react";
import type { Op } from "./compiler/op";
import { printApi, type PrintRequest } from "./print-api";
import DrawerSvg from "./DrawerSvg";
import AppDialog from "@/components/ui-app/AppDialog";
import AppButton from "@/components/ui-app/AppButton";
import AppLink from "@/components/ui-app/AppLink";
import AppCheckbox from "@/components/ui-app/AppCheckbox";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

interface DrawerDialogProps {
  isOpen: boolean;
  ops?: Op[];
  pages?: Op[][];
  width?: number;
  height?: number;
  scale?: number;
  title?: string;
  kind?: string;
  onClose: () => void;
  onPrint?: () => void;
}

export default function DrawerDialog({
  isOpen,
  ops: opsProp = [],
  pages,
  width = 210,
  height = 297,
  scale = 1.5,
  title = "プレビュー",
  kind,
  onClose,
  onPrint,
}: DrawerDialogProps) {
  const [pageIndex, setPageIndex] = useState(0);
  const [settingList, setSettingList] = useState<string[]>(["手動"]);
  const [settingSelect, setSettingSelect] = useState("手動");
  const [printPref, setPrintPref] = useState("手動");
  const [setDefaultChecked, setSetDefaultChecked] = useState(true);

  const currentOps = pages ? pages[pageIndex] ?? [] : opsProp;
  const viewBox = `0 0 ${width} ${height}`;

  useEffect(() => {
    if (!isOpen) return;
    (async () => {
      try {
        const result = await printApi.listPrintSetting();
        setSettingList(["手動", ...result]);
        let pref: string | null = null;
        if (kind) {
          pref = await printApi.getPrintPref(kind);
        }
        const val = pref ?? "手動";
        setPrintPref(val);
        setSettingSelect(val);
      } catch {
        // print server may not be available
      }
    })();
  }, [isOpen, kind]);

  function gotoPage(index: number) {
    if (pages && index >= 0 && index < pages.length) {
      setPageIndex(index);
    }
  }

  async function handlePrint() {
    const req: PrintRequest = {
      setup: [],
      pages: pages || [currentOps],
    };
    try {
      await printApi.printDrawer(
        req,
        settingSelect === "手動" ? "" : settingSelect,
      );
    } catch (e) {
      alert("印刷に失敗しました: " + (e instanceof Error ? e.message : String(e)));
      return;
    }
    if (setDefaultChecked && settingSelect !== printPref && kind) {
      printApi.setPrintPref(kind, settingSelect);
    }
    onPrint?.();
    onClose();
  }

  return (
    <AppDialog
      open={isOpen}
      onClose={onClose}
      title={title}
      dismissible={false}
      className="top-[30px] translate-y-0 w-auto max-w-none max-h-[calc(100vh-60px)]"
    >
      {pages && pages.length >= 2 && (
        <div className="flex items-center gap-2 mb-2">
          <AppLink onClick={() => gotoPage(pageIndex - 1)}>&lt;</AppLink>
          <span>
            {pageIndex + 1} / {pages.length}
          </span>
          <AppLink onClick={() => gotoPage(pageIndex + 1)}>&gt;</AppLink>
        </div>
      )}
      <DrawerSvg
        ops={currentOps}
        viewBox={viewBox}
        width={`${width * scale}`}
        height={`${height * scale}`}
      />
      <div className="flex items-center gap-2 mt-1">
        <div>設定</div>
        <Select
          value={settingSelect}
          onValueChange={(v) => setSettingSelect(v as string)}
          items={settingList.map((s) => ({ label: s, value: s }))}
        >
          <SelectTrigger size="sm" className="w-[12em]">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {settingList.map((s) => (
              <SelectItem key={s} value={s}>
                {s}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <AppCheckbox
          checked={setDefaultChecked}
          onCheckedChange={({ checked }) => setSetDefaultChecked(!!checked)}
        >
          既定に
        </AppCheckbox>
      </div>
      <div className="flex justify-end gap-2 mt-2">
        <AppButton onClick={handlePrint} size="xs" variant="primary">
          印刷
        </AppButton>
        <AppButton onClick={onClose} size="xs">
          キャンセル
        </AppButton>
      </div>
    </AppDialog>
  );
}
