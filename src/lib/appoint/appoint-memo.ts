export function parseAppointMemo(memo: string): {
  memoString: string;
  tags: string[];
} {
  const tagStart = memo.indexOf("{{");
  if (tagStart >= 0) {
    const tagEnd = memo.indexOf("}}");
    if (tagStart < tagEnd) {
      const tagString = memo.substring(tagStart + 2, tagEnd);
      const tags = tagString.split(/[,、]/).map((s) => s.trim());
      const left = memo.substring(0, tagStart).trim();
      const right = memo.substring(tagEnd + 2).trim();
      const memoString = left === "" ? right : `${left} ${right}`;
      return { memoString, tags };
    }
  }
  return { memoString: memo, tags: [] };
}
