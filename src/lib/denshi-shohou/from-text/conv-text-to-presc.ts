import { PrescInfoData } from "../presc-info";
import { parseShohou as parseShohou3 } from "../parse-shohou3";
import { shohouToPrescInfo } from "../denshi-tmpl";

export async function convTextToPresc(content: string, visitId: number): Promise<PrescInfoData> {
  const shohou = parseShohou3(content);
  if (typeof shohou === "string") {
    throw new Error(shohou);
  }
  let data: PrescInfoData = await shohouToPrescInfo(shohou, visitId);
  //await shohowConv(data);
  return data;
  // const d: DenshiEditorDialog = new DenshiEditorDialog({
  //   target: document.body,
  //   props: {
  //     destroy: () => d.$destroy(),
  //     title: "電子処方に変換",
  //     orig: data,
  //     at,
  //     patientId,
  //     onEnter: async (presc: PrescInfoData) => {
  //       let newText: m.Text = {
  //         textId: 0,
  //         visitId: visit.visitId,
  //         content: "",
  //       };
  //       TextMemoWrapper.setTextMemo(newText, {
  //         kind: "shohou",
  //         shohou: presc,
  //         prescriptionId: undefined,
  //       });
  //       await api.enterText(newText);
  //     },
  //   },
  // });
}
