import type { Box } from "../../compiler/box";
import type { DrawerContext } from "../../compiler/context";
import * as x from "./xsplit";
import * as b from "../../compiler/box";
import * as c from "../../compiler/compiler";
import type { VAlign } from "../../compiler/align";

export interface Item {
  width: (ctx: DrawerContext) => number | { kind: "gap" } | { kind: "at"; at: number };
  render: (ctx: DrawerContext, box: Box) => void;
}

export type Decorator = (ctx: DrawerContext, box: Box, orig: (ctx: DrawerContext, box: Box) => void) => void;

export function t(text: string, opt?: {
  valign?: VAlign;
  font?: string;
  decorator?: Decorator;
}): Item {
  const orig = (ctx: DrawerContext, box: Box) => {
    const valign: VAlign = opt?.valign ?? "center";
    c.withFont(ctx, opt?.font, () => c.drawText(ctx, text, box, "left", valign));
  };
  const decorator = opt?.decorator;
  return {
    width: (ctx) => c.textWidth(ctx, text),
    render: (ctx, box) => {
      if (decorator) {
        decorator(ctx, box, orig);
      } else {
        orig(ctx, box);
      }
    },
  };
}

export function fixed(w: number, render?: (ctx: DrawerContext, box: Box) => void): Item {
  return {
    width: () => w,
    render: (ctx, box) => {
      if (render) render(ctx, box);
    },
  };
}

export function gap(render?: (ctx: DrawerContext, box: Box) => void): Item {
  return {
    width: () => ({ kind: "gap" }),
    render: render ?? (() => {}),
  };
}

export function renderRow(ctx: DrawerContext, row: Box, ...items: Item[]) {
  const splits = items.map((item) => {
    const w = item.width(ctx);
    if (typeof w === "number") {
      return x.fixed(w);
    } else if (w.kind === "gap") {
      return x.gap();
    } else {
      return x.at(w.at);
    }
  });
  const bs = b.splitToColumns(row, x.split(...splits));
  for (let i = 0; i < items.length; i++) {
    items[i].render(ctx, bs[i]);
  }
}
