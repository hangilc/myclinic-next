"use client";

import { useEffect, useMemo, useState } from "react";
import type { VisitEx } from "@/lib/models/visit-ex";
import { getConfig } from "@/lib/api";
import {
  dxKasanAppliedSchema,
  resolveDxKasanLevel,
  type DxKasanApplied,
} from "@/lib/models/dx-kasan";
import { enterRegularShinryou } from "./helper";
import {
  getRegularNames,
  type ConductSpec,
  type RegularName,
  type RegularNamesSet,
} from "./regular-names";
import {
  resolveAdaptToCheck,
} from "./adapt-to-check/adapt-to-check-resolver";
import { createAdaptToCheckContext } from "./adapt-to-check/adapt-to-check-context";
import AppDialog from "@/components/ui-app/AppDialog";
import AppButton from "@/components/ui-app/AppButton";

interface RegularDialogProps {
  isOpen: boolean;
  onClose: () => void;
  visit: VisitEx;
  onEnter?: (visitId: number) => Promise<void> | void;
}

class Item {
  regularName: RegularName;
  checked: boolean;

  constructor(regularName: RegularName, checked: boolean) {
    this.regularName = regularName;
    this.checked = checked;
  }

  isSeparator(): boolean {
    return this.regularName === "---";
  }

  label(): string {
    const rn = this.regularName;
    if (typeof rn === "string") {
      return rn;
    }
    return rn.label;
  }

  nameForCheck(): string | null {
    const rn = this.regularName;
    if (typeof rn === "string") {
      return rn === "---" ? null : rn;
    }
    if ("name" in rn) {
      return rn.name;
    }
    return null;
  }

  conductSpec(): ConductSpec | null {
    const rn = this.regularName;
    if (typeof rn === "object" && rn !== null && "conduct" in rn) {
      return rn.conduct;
    }
    return null;
  }

  matchesName(name: string): boolean {
    return this.nameForCheck() === name;
  }
}

export default function RegularDialog({
  isOpen,
  onClose,
  visit,
  onEnter,
}: RegularDialogProps) {
  const [leftItems, setLeftItems] = useState<Item[]>([]);
  const [rightItems, setRightItems] = useState<Item[]>([]);
  const [bottomItems, setBottomItems] = useState<Item[]>([]);
  const [enterError, setEnterError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const allItems = useMemo(
    () => [...leftItems, ...rightItems, ...bottomItems],
    [leftItems, rightItems, bottomItems],
  );

  useEffect(() => {
    if (!isOpen) {
      return;
    }
    let cancelled = false;
    const load = async () => {
      const at = visit.visitedAt.substring(0, 10);
      const [dxSeries, regularNames] = await Promise.all([
        getDxKasanSeries(),
        getRegularNames(at),
      ]);
      const level = resolveDxKasanLevel(dxSeries, at);
      const names = adaptRegularNamesToDxKasan(regularNames, level);
      if (cancelled) {
        return;
      }
      setEnterError(null);
      setIsSubmitting(false);
      setLeftItems(names.left?.map(regularNameToItem) ?? []);
      setRightItems(names.right?.map(regularNameToItem) ?? []);
      setBottomItems(names.bottom?.map(regularNameToItem) ?? []);
    };
    void load();
    return () => {
      cancelled = true;
    };
  }, [isOpen, visit.visitedAt]);

  function updateItemByName(name: string, checked: boolean) {
    setLeftItems((prev) => updateChecked(prev, name, checked));
    setRightItems((prev) => updateChecked(prev, name, checked));
    setBottomItems((prev) => updateChecked(prev, name, checked));
  }

  async function applyCheck(
    section: "left" | "right" | "bottom",
    index: number,
    checked: boolean,
  ) {
    const item =
      section === "left"
        ? leftItems[index]
        : section === "right"
          ? rightItems[index]
          : bottomItems[index];

    if (!item || item.isSeparator()) {
      return;
    }

    if (section === "left") {
      setLeftItems((prev) => setItemChecked(prev, index, checked));
    } else if (section === "right") {
      setRightItems((prev) => setItemChecked(prev, index, checked));
    } else {
      setBottomItems((prev) => setItemChecked(prev, index, checked));
    }

    const name = item.nameForCheck();
    if (!name) {
      return;
    }

    const at = visit.visitedAt.substring(0, 10);
    const adaptToCheck = resolveAdaptToCheck(at);
    const ctx = createAdaptToCheckContext(visit.visitId);
    const procs = await adaptToCheck(name, checked, ctx);
    procs.forEach((proc) => updateItemByName(proc.name, proc.check));
  }

  async function handleEnter() {
    setEnterError(null);
    setIsSubmitting(true);

    const regularNames: string[] = [];
    const conductSpecs: ConductSpec[] = [];

    allItems
      .filter((item) => item.checked && !item.isSeparator())
      .forEach((item) => {
        const conduct = item.conductSpec();
        if (conduct) {
          conductSpecs.push(conduct);
          return;
        }
        const name = item.nameForCheck();
        if (name) {
          regularNames.push(name);
        }
      });

    try {
      await enterRegularShinryou(visit, regularNames, conductSpecs);
      await onEnter?.(visit.visitId);
      onClose();
    } catch (error) {
      const message =
        error instanceof Error ? error.message : "入力に失敗しました。";
      setEnterError(message || "入力に失敗しました。");
    } finally {
      setIsSubmitting(false);
    }
  }

  function renderItem(item: Item, section: "left" | "right" | "bottom", i: number) {
    if (item.isSeparator()) {
      return <div key={`${section}-sep-${i}`} className="h-[1em]" />;
    }
    return (
      <div key={`${section}-${item.label()}-${i}`}>
        <div className="flex items-center gap-2">
          <input
            type="checkbox"
            checked={item.checked}
            onChange={(event) => {
              void applyCheck(section, i, event.target.checked);
            }}
          />
          <div className="text-sm">{item.label()}</div>
        </div>
      </div>
    );
  }

  return (
    <AppDialog
      open={isOpen}
      onClose={onClose}
      title="診療行為入力"
      className="w-fit max-w-[640px]"
      footer={
        <>
          <AppButton
            size="sm"
            variant="primary"
            onClick={() => void handleEnter()}
            loading={isSubmitting}
            disabled={isSubmitting}
          >
            入力
          </AppButton>
          <AppButton
            size="sm"
            variant="outline"
            onClick={onClose}
            disabled={isSubmitting}
          >
            キャンセル
          </AppButton>
        </>
      }
    >
      {enterError ? (
        <div className="mb-3">
          <div className="text-[#e53e3e] text-sm">{enterError}</div>
        </div>
      ) : null}
      <div className="flex flex-col gap-2">
        <div className="grid grid-cols-[max-content_max-content] w-fit gap-2">
          <div>
            <div className="flex flex-col gap-1 md:pr-2">
              {leftItems.map((item, i) => renderItem(item, "left", i))}
            </div>
          </div>
          <div>
            <div className="flex flex-col gap-2 md:pl-2">
              {rightItems.map((item, i) => renderItem(item, "right", i))}
            </div>
          </div>
        </div>
        <div>
          <div className="flex flex-col gap-2 md:items-center">
            {bottomItems.map((item, i) => renderItem(item, "bottom", i))}
          </div>
        </div>
      </div>
    </AppDialog>
  );
}

async function getDxKasanSeries(): Promise<DxKasanApplied[]> {
  const value = await getConfig("dx-kasan");
  if (!value) {
    return [];
  }
  const parsed = dxKasanAppliedSchema.array().safeParse(value);
  return parsed.success ? parsed.data : [];
}

function regularNameToItem(regularName: RegularName): Item {
  return new Item(regularName, false);
}

function updateChecked(items: Item[], name: string, checked: boolean): Item[] {
  let changed = false;
  const next = items.map((item) => {
    if (item.matchesName(name) && item.checked !== checked) {
      changed = true;
      return new Item(item.regularName, checked);
    }
    return item;
  });
  return changed ? next : items;
}

function setItemChecked(
  items: Item[],
  index: number,
  checked: boolean,
): Item[] {
  if (index < 0 || index >= items.length) {
    return items;
  }
  const target = items[index];
  if (target.checked === checked) {
    return items;
  }
  const next = [...items];
  next[index] = new Item(target.regularName, checked);
  return next;
}

function adaptRegularNamesToDxKasan(
  set: RegularNamesSet,
  dxLevel: number | undefined,
): RegularNamesSet {
  if (dxLevel === 1) {
    const left = set.left.filter((e) => {
      if (typeof e === "string") {
        return true;
      }
      switch (e.label) {
        case "医療ＤＸ推進２（初診）":
        case "医療ＤＸ推進３（初診）":
          return false;
        default:
          return true;
      }
    });
    return { left, right: set.right, bottom: set.bottom };
  }
  if (dxLevel === 2) {
    const left = set.left.filter((e) => {
      if (typeof e === "string") {
        return true;
      }
      switch (e.label) {
        case "医療ＤＸ推進１（初診）":
        case "医療ＤＸ推進３（初診）":
          return false;
        default:
          return true;
      }
    });
    return { left, right: set.right, bottom: set.bottom };
  }
  if (dxLevel === 3) {
    const left = set.left.filter((e) => {
      if (typeof e === "string") {
        return true;
      }
      switch (e.label) {
        case "医療ＤＸ推進１（初診）":
        case "医療ＤＸ推進２（初診）":
          return false;
        default:
          return true;
      }
    });
    return { left, right: set.right, bottom: set.bottom };
  }
  return set;
}
