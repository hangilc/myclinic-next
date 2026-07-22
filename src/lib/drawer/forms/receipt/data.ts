import type { DrawerContext } from "../../compiler/context";
import type { ReceiptDrawerData } from "./receipt-drawer-data";
import * as c from "../../compiler/compiler";
import * as b from "../../compiler/box";
import type { Box } from "../../compiler/box";
import { stringDrawWidth } from "../../compiler/char-width";

export function drawData(ctx: DrawerContext, data: ReceiptDrawerData) {
  renderPatient(ctx, data.patientName ?? "", c.getMark(ctx, "nameBox").box);
  renderKingaku(ctx, data.charge ?? 0, c.getMark(ctx, "kingakuBox").box);
  renderVisitDate(ctx, data.visitDate ?? "", c.getMark(ctx, "dateBox").box);
  renderIssueDate(ctx, data.issueDate ?? "", c.getMark(ctx, "issueBox").box);
  renderDetail(ctx, data.patientId ?? "", c.getMark(ctx, "patientIdBox").box);
  renderDetail(ctx, data.hoken ?? "", c.getMark(ctx, "hokenBox").box);
  renderDetail(
    ctx,
    formatFutanWari(data.futanWari ?? ""),
    c.getMark(ctx, "futanWariBox").box,
  );
  renderDetail(ctx, data.shoshin ?? "", c.getMark(ctx, "shoshinBox").box);
  renderDetail(ctx, data.kanri ?? "", c.getMark(ctx, "kanriBox").box);
  renderDetail(ctx, data.zaitaku ?? "", c.getMark(ctx, "zaitakuBox").box);
  renderDetail(ctx, data.kensa ?? "", c.getMark(ctx, "kensaBox").box);
  renderDetail(ctx, data.gazou ?? "", c.getMark(ctx, "gazouBox").box);
  renderDetail(ctx, data.touyaku ?? "", c.getMark(ctx, "touyakuBox").box);
  renderDetail(ctx, data.chuusha ?? "", c.getMark(ctx, "chuushaBox").box);
  renderDetail(ctx, data.shochi ?? "", c.getMark(ctx, "shochiBox").box);
  renderDetail(ctx, data.sonota ?? "", c.getMark(ctx, "sonotaBox").box);
  renderDetail(ctx, data.souten ?? "", c.getMark(ctx, "soutenBox").box);
  renderHokengai(
    ctx,
    data.hokengai ?? [],
    [1, 2, 3, 4].map((i) => c.getMark(ctx, `hokengai${i}Box`).box),
  );
  renderInstitute(
    ctx,
    data.clinicName ?? "",
    data.addressLines ?? [],
    c.getMark(ctx, "instituteBox").box,
  );
}

function formatFutanWari(futanWari: string) {
  if (futanWari) {
    futanWari = futanWari.replace(/割$/, "");
    futanWari = futanWari + "割";
  }
  return futanWari;
}

function renderPatient(ctx: DrawerContext, name: string, box: Box) {
  const font = "mincho-6";
  c.setFont(ctx, font);
  const fontSize = c.currentFontSize(ctx);
  if (stringDrawWidth(name, fontSize) <= b.width(box)) {
    c.drawText(ctx, name, box, "center", "bottom");
  } else {
    c.setFont(ctx, "mincho-4");
    c.paragraph(ctx, name, box, { valign: "bottom" });
    c.setFont(ctx, font);
  }
}

function renderKingaku(ctx: DrawerContext, kingaku: number, box: Box) {
  // if (kingaku > 0) {
    c.setFont(ctx, "gothic-5");
    const s = kingaku.toLocaleString();
    c.drawText(ctx, s, box, "right", "bottom");
  // }
}

function renderDate(ctx: DrawerContext, date: string, box: Box) {
  // The data layer pre-formats dates via FormatDate.f2 (e.g. "令和8年4月9日"),
  // so the input is already a Japanese-era string. Just render it as-is.
  c.setFont(ctx, "mincho-4");
  if (date) {
    c.drawText(ctx, date, box, "left", "center");
  }
}

function renderVisitDate(ctx: DrawerContext, date: string, box: Box) {
  renderDate(ctx, date, box);
}

function renderIssueDate(ctx: DrawerContext, date: string, box: Box) {
  renderDate(ctx, date, box);
}

function renderDetail(ctx: DrawerContext, text: string, box: Box) {
  c.setFont(ctx, "mincho-4");
  c.drawText(ctx, text, box, "center", "center");
}

function renderHokengai(ctx: DrawerContext, hokengai: string[], boxes: Box[]) {
  c.setFont(ctx, "mincho-2.6");
  for (let i = 0; i < hokengai.length; i++) {
    const str = hokengai[i];
    if (i < boxes.length) {
      const box = b.modify(boxes[i], b.shrinkHoriz(1, 0));
      c.drawText(ctx, str, box, "left", "center");
    }
  }
}

function renderInstitute(
  ctx: DrawerContext,
  name: string,
  addressLines: string[],
  box: Box,
) {
  const rows = b.splitToRows(box, b.splitAt(5));
  c.setFont(ctx, "gothic-4");
  c.drawText(ctx, name, rows[0], "left", "top");
  c.setFont(ctx, "gothic-2.6");
  c.drawTexts(ctx, addressLines, rows[1], { leading: 1 });
}

