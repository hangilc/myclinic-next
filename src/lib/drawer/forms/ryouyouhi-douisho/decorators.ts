import * as c from "../../compiler/compiler";
import * as b from "../../compiler/box";
import type { Decorator } from "./row-renderer";

export function circleMark(
  pred: boolean,
  opt: { radius?: number; pen?: string } = {}
): { decorator: Decorator } {
  const radius = opt.radius || 2.5;
  const pen = opt.pen || "data-thin";
  return {
    decorator: (ctx, box, orig) => {
      orig(ctx, box);
      if (pred) {
        c.withPen(ctx, pen, () => {
          c.circle(ctx, b.cx(box), b.cy(box), radius);
        });
      }
    },
  };
}
