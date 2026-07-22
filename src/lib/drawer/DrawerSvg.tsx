"use client";

import { useEffect, useRef } from "react";
import type { Op } from "./compiler/op";
import { drawerToSvg } from "./drawer-svg";

interface DrawerSvgProps {
  ops: Op[];
  viewBox: string;
  width: string;
  height: string;
  displayWidth?: string;
  displayHeight?: string;
  children?: React.ReactNode;
}

export default function DrawerSvg({
  ops,
  viewBox,
  width,
  height,
  displayWidth,
  displayHeight,
  children,
}: DrawerSvgProps) {
  const wrapperRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = wrapperRef.current;
    if (!el) return;
    el.innerHTML = "";
    try {
      const svg = drawerToSvg(ops, { viewBox, width, height });
      el.appendChild(svg);
    } catch (ex) {
      alert(ex);
    }
  }, [ops, viewBox, width, height]);

  return (
    <div style={{ position: "relative" }}>
      <div
        ref={wrapperRef}
        style={{
          width: displayWidth,
          height: displayHeight,
          overflow: "auto",
        }}
      />
      {children}
    </div>
  );
}
