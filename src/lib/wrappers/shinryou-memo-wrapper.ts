import type { RezeptComment } from "@/lib/rezept/rezept-types";

export class ShinryouMemoWrapper {
  data: Record<string, unknown>;

  constructor(memo: Record<string, unknown> | undefined) {
    this.data = memo ? { ...memo } : {};
  }

  static from(memo: Record<string, unknown> | undefined): ShinryouMemoWrapper {
    return new ShinryouMemoWrapper(memo);
  }

  getComments(): RezeptComment[] {
    const comments = this.data.comments;
    if (!Array.isArray(comments)) return [];
    return comments.filter(
      (c): c is RezeptComment =>
        typeof c === "object" && c !== null && "code" in c && "text" in c
    );
  }

  setComments(comments: RezeptComment[]) {
    if (comments.length === 0) {
      const { comments: _, ...rest } = this.data;
      this.data = rest;
    } else {
      this.data = { ...this.data, comments };
    }
  }

  toMemo(): Record<string, unknown> | undefined {
    return Object.keys(this.data).length === 0 ? undefined : this.data;
  }
}

// メモレコードを直接（in-place）変更するヘルパー（fixer の modifier 用）

export function addMemoComment(
  memo: Record<string, unknown>,
  comment: RezeptComment,
): void {
  const comments = Array.isArray(memo.comments) ? [...memo.comments] : [];
  comments.push(comment);
  memo.comments = comments;
}

export function upsertMemoComment(
  memo: Record<string, unknown>,
  comment: RezeptComment,
): void {
  const comments = Array.isArray(memo.comments) ? [...memo.comments] : [];
  const index = comments.findIndex(
    (c) => typeof c === "object" && c !== null && c.code === comment.code,
  );
  if (index < 0) {
    comments.push(comment);
  } else {
    comments[index] = comment;
  }
  memo.comments = comments;
}
