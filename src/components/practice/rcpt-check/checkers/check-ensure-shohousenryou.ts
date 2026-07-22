import type { RcptVisitError } from "../check";
import { CheckerContext } from "../checker-context";
import type { RezeptComment } from "@/lib/rezept/rezept-types";
import {
  addMemoComment,
  ShinryouMemoWrapper,
} from "@/lib/wrappers/shinryou-memo-wrapper";

// 栄養保持目的で投与する経腸栄養剤等を処方した場合、処方箋料の
// レセプトに投与理由のコメントが必要（令和6年6月以降、記載がないと
// 保険給付外）。処方薬（電子処方箋）に対象薬があり、かつ処方箋料が
// 算定されているのにコメントがない場合、エラーと修正（コメント追加）を提示する。
const SHOHOUSENRYOU_PREFIX = "処方箋料";

// 薬品名称 -> 処方箋料に必要なレセプトコメント（自由文コメント 810000001）。
const requiredCommentMap: Record<string, RezeptComment> = {
  "エンシュア・Ｈ": {
    code: 810000001,
    text: "エンシュア・Ｈの処方は、嚥下機能低下により経口食事摂取が困難なため、栄養保持目的で投与",
  },
};

function hasComment(comments: RezeptComment[], required: RezeptComment): boolean {
  // 810000001 は自由文の汎用コードなので、コード＋本文の一致で判定する。
  return comments.some(
    (c) => c.code === required.code && c.text === required.text,
  );
}

export async function checkEnsureShohousenryou(
  visitId: number,
  ctx: CheckerContext,
): Promise<RcptVisitError[]> {
  const drugNames = await ctx.listShohouDrugNames(visitId);
  // 対象薬ごとに必要なコメントを収集（同一コメントは1つに集約）。
  const required = new Map<string, { name: string; comment: RezeptComment }>();
  for (const name of drugNames) {
    const comment = requiredCommentMap[name];
    if (comment) {
      required.set(`${comment.code}:${comment.text}`, { name, comment });
    }
  }
  if (required.size === 0) return [];

  const shinryouList = await ctx.listShinryouNames(visitId);
  const shohousenryou = shinryouList.find((s) =>
    s.name.startsWith(SHOHOUSENRYOU_PREFIX),
  );
  if (shohousenryou === undefined) return [];

  const memo = await ctx.getShinryouMemo(visitId, shohousenryou.shinryouId);
  const comments = ShinryouMemoWrapper.from(memo).getComments();

  const errors: RcptVisitError[] = [];
  for (const { name, comment } of required.values()) {
    if (hasComment(comments, comment)) continue;
    errors.push({
      message: `処方箋料: ${name}には「${comment.text}」のコメントが必要です。`,
      fixes: [
        {
          label: "コメントを追加",
          fix: ctx.modifyShinryouMemoFixer(
            visitId,
            shohousenryou.shinryouId,
            (m) => {
              addMemoComment(m, comment);
            },
          ),
        },
      ],
    });
  }
  return errors;
}
