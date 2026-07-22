"use client";

import type { Text } from "@/lib/models/text";
import { TextWrapper } from "@/lib/wrappers/text-wrapper";
import RegularText from "./text/RegularText";
import ShohouText from "./text/ShohouText";

interface RecordTextProps {
  text: Text;
  at: string;
}

export default function RecordText({ text, at }: RecordTextProps) {
  const memo = new TextWrapper(text).getMemo();
  if (memo) {
    return <ShohouText memo={memo} textId={text.textId} visitId={text.visitId} at={at} />;
  }
  return <RegularText text={text} />;
}
